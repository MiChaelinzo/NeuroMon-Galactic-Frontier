import { Context } from '@devvit/public-api';
import { Creature, CreatureStats, CreatureType, CreatureRarity, GameSession } from '../types/index.js';
import { StorageManager } from '../utils/storage.js';
import { CreatureGenerator } from '../utils/creatureGenerator.js';
import { CREATURE_SPECIES } from '../data/creatureSpecies.js';
import { ErrorHandler } from '../utils/errorHandler.js';

export interface CreatureFilterOptions {
  type?: CreatureType;
  rarity?: CreatureRarity;
  minLevel?: number;
  maxLevel?: number;
  isShiny?: boolean;
  hasNickname?: boolean;
}

export interface CreatureSortOptions {
  sortBy: 'level' | 'rarity' | 'type' | 'capturedAt' | 'name' | 'stats';
  sortOrder: 'asc' | 'desc';
  statType?: 'health' | 'attack' | 'defense' | 'speed' | 'energy';
}

export interface CreatureInventoryStats {
  totalCreatures: number;
  creaturesByType: Record<CreatureType, number>;
  creaturesByRarity: Record<CreatureRarity, number>;
  averageLevel: number;
  shinyCount: number;
  uniqueSpecies: number;
}

export class CreatureManager {
  private context: Context;
  private storageManager: StorageManager;

  constructor(context: Context) {
    this.context = context;
    this.storageManager = new StorageManager(context);
  }

  /**
   * Get all creatures for a player with optional filtering and sorting
   */
  async getPlayerCreatures(
    userId: string,
    filters?: CreatureFilterOptions,
    sort?: CreatureSortOptions
  ): Promise<Creature[]> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      let creatures = [...gameState.creatures];

      // Apply filters
      if (filters) {
        creatures = this.applyFilters(creatures, filters);
      }

      // Apply sorting
      if (sort) {
        creatures = this.applySorting(creatures, sort);
      }

      return creatures;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Get a specific creature by ID
   */
  async getCreature(userId: string, creatureId: string): Promise<Creature | null> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        return null;
      }

      const creature = gameState.creatures.find(c => c.id === creatureId);
      return creature || null;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      return null;
    }
  }

  /**
   * Add a new creature to player's collection
   */
  async addCreature(userId: string, creature: Creature): Promise<boolean> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      // Verify creature belongs to this player
      if (creature.ownerId !== userId) {
        throw new Error('Creature does not belong to this player');
      }

      // Check for duplicate creature IDs
      const existingCreature = gameState.creatures.find(c => c.id === creature.id);
      if (existingCreature) {
        throw new Error('Creature with this ID already exists');
      }

      gameState.creatures.push(creature);
      gameState.lastSaved = new Date();
      
      await this.storageManager.saveGameState(userId, gameState);
      
      console.log(`Added creature ${creature.name} (${creature.id}) to player ${userId}`);
      return true;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Remove a creature from player's collection
   */
  async removeCreature(userId: string, creatureId: string): Promise<boolean> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      const creatureIndex = gameState.creatures.findIndex(c => c.id === creatureId);
      if (creatureIndex === -1) {
        const error = new Error('Creature not found');
        const gameError = ErrorHandler.handleError(error, playerId);
        throw new Error(ErrorHandler.getUserMessage(gameError));
      }

      // Don't allow removing the last creature
      if (gameState.creatures.length === 1) {
        throw new Error('Cannot remove your last creature');
      }

      const removedCreature = gameState.creatures.splice(creatureIndex, 1)[0];
      gameState.lastSaved = new Date();
      
      await this.storageManager.saveGameState(userId, gameState);
      
      console.log(`Removed creature ${removedCreature.name} (${creatureId}) from player ${userId}`);
      return true;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Update creature nickname
   */
  async setCreatureNickname(userId: string, creatureId: string, nickname: string): Promise<boolean> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      const creature = gameState.creatures.find(c => c.id === creatureId);
      if (!creature) {
        const error = new Error('Creature not found');
        const gameError = ErrorHandler.handleError(error, userId);
        throw new Error(ErrorHandler.getUserMessage(gameError));
      }

      // Validate nickname
      if (nickname.length > 20) {
        throw new Error('Nickname must be 20 characters or less');
      }

      if (nickname.trim().length === 0) {
        creature.nickname = undefined;
      } else {
        creature.nickname = nickname.trim();
      }

      gameState.lastSaved = new Date();
      await this.storageManager.saveGameState(userId, gameState);
      
      console.log(`Updated creature ${creatureId} nickname to "${creature.nickname || 'none'}"`);
      return true;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Calculate creature's effective stats including level bonuses
   */
  calculateEffectiveStats(creature: Creature): CreatureStats {
    const species = CREATURE_SPECIES[creature.speciesId];
    if (!species) {
      return creature.stats;
    }

    // Calculate level-based stat bonuses
    const levelBonus = (creature.level - 1) * 0.1;
    const shinyBonus = creature.isShiny ? 0.2 : 0;
    const totalBonus = 1 + levelBonus + shinyBonus;

    return {
      health: Math.floor(creature.stats.health * totalBonus),
      maxHealth: Math.floor(creature.stats.maxHealth * totalBonus),
      attack: Math.floor(creature.stats.attack * totalBonus),
      defense: Math.floor(creature.stats.defense * totalBonus),
      speed: Math.floor(creature.stats.speed * totalBonus),
      energy: Math.floor(creature.stats.energy * totalBonus),
      maxEnergy: Math.floor(creature.stats.maxEnergy * totalBonus)
    };
  }

  /**
   * Heal creature to full health and energy
   */
  async healCreature(userId: string, creatureId: string): Promise<boolean> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      const creature = gameState.creatures.find(c => c.id === creatureId);
      if (!creature) {
        throw new Error('Creature not found');
      }

      const effectiveStats = this.calculateEffectiveStats(creature);
      creature.stats.health = effectiveStats.maxHealth;
      creature.stats.energy = effectiveStats.maxEnergy;

      gameState.lastSaved = new Date();
      await this.storageManager.saveGameState(userId, gameState);
      
      console.log(`Healed creature ${creature.name} (${creatureId}) to full health and energy`);
      return true;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Get inventory statistics
   */
  async getInventoryStats(userId: string): Promise<CreatureInventoryStats> {
    try {
      const creatures = await this.getPlayerCreatures(userId);
      
      const stats: CreatureInventoryStats = {
        totalCreatures: creatures.length,
        creaturesByType: {
          [CreatureType.ENERGY]: 0,
          [CreatureType.MATTER]: 0,
          [CreatureType.QUANTUM]: 0,
          [CreatureType.HYBRID]: 0
        },
        creaturesByRarity: {
          [CreatureRarity.COMMON]: 0,
          [CreatureRarity.UNCOMMON]: 0,
          [CreatureRarity.RARE]: 0,
          [CreatureRarity.EPIC]: 0,
          [CreatureRarity.LEGENDARY]: 0
        },
        averageLevel: 0,
        shinyCount: 0,
        uniqueSpecies: 0
      };

      if (creatures.length === 0) {
        return stats;
      }

      let totalLevel = 0;
      const uniqueSpeciesSet = new Set<string>();

      creatures.forEach(creature => {
        // Count by type
        stats.creaturesByType[creature.type]++;
        
        // Count by rarity
        stats.creaturesByRarity[creature.rarity]++;
        
        // Track level for average
        totalLevel += creature.level;
        
        // Count shinies
        if (creature.isShiny) {
          stats.shinyCount++;
        }
        
        // Track unique species
        uniqueSpeciesSet.add(creature.speciesId);
      });

      stats.averageLevel = Math.round((totalLevel / creatures.length) * 10) / 10;
      stats.uniqueSpecies = uniqueSpeciesSet.size;

      return stats;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Get creatures by species
   */
  async getCreaturesBySpecies(userId: string, speciesId: string): Promise<Creature[]> {
    try {
      const creatures = await this.getPlayerCreatures(userId);
      return creatures.filter(creature => creature.speciesId === speciesId);
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      return [];
    }
  }

  /**
   * Check if player owns a specific species
   */
  async hasSpecies(userId: string, speciesId: string): Promise<boolean> {
    try {
      const creatures = await this.getCreaturesBySpecies(userId, speciesId);
      return creatures.length > 0;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get player's strongest creature (by total stats)
   */
  async getStrongestCreature(userId: string): Promise<Creature | null> {
    try {
      const creatures = await this.getPlayerCreatures(userId);
      if (creatures.length === 0) {
        return null;
      }

      return creatures.reduce((strongest, current) => {
        const strongestTotal = this.calculateTotalStats(strongest);
        const currentTotal = this.calculateTotalStats(current);
        return currentTotal > strongestTotal ? current : strongest;
      });
    } catch (error) {
      return null;
    }
  }

  /**
   * Private helper methods
   */
  private applyFilters(creatures: Creature[], filters: CreatureFilterOptions): Creature[] {
    return creatures.filter(creature => {
      if (filters.type && creature.type !== filters.type) return false;
      if (filters.rarity && creature.rarity !== filters.rarity) return false;
      if (filters.minLevel && creature.level < filters.minLevel) return false;
      if (filters.maxLevel && creature.level > filters.maxLevel) return false;
      if (filters.isShiny !== undefined && creature.isShiny !== filters.isShiny) return false;
      if (filters.hasNickname !== undefined) {
        const hasNickname = !!creature.nickname;
        if (hasNickname !== filters.hasNickname) return false;
      }
      return true;
    });
  }

  private applySorting(creatures: Creature[], sort: CreatureSortOptions): Creature[] {
    return creatures.sort((a, b) => {
      let comparison = 0;

      switch (sort.sortBy) {
        case 'level':
          comparison = a.level - b.level;
          break;
        case 'rarity':
          const rarityOrder = [
            CreatureRarity.COMMON,
            CreatureRarity.UNCOMMON,
            CreatureRarity.RARE,
            CreatureRarity.EPIC,
            CreatureRarity.LEGENDARY
          ];
          comparison = rarityOrder.indexOf(a.rarity) - rarityOrder.indexOf(b.rarity);
          break;
        case 'type':
          comparison = a.type.localeCompare(b.type);
          break;
        case 'capturedAt':
          comparison = a.capturedAt.getTime() - b.capturedAt.getTime();
          break;
        case 'name':
          const aName = a.nickname || a.name;
          const bName = b.nickname || b.name;
          comparison = aName.localeCompare(bName);
          break;
        case 'stats':
          if (sort.statType) {
            comparison = a.stats[sort.statType] - b.stats[sort.statType];
          } else {
            comparison = this.calculateTotalStats(a) - this.calculateTotalStats(b);
          }
          break;
      }

      return sort.sortOrder === 'desc' ? -comparison : comparison;
    });
  }

  private calculateTotalStats(creature: Creature): number {
    const stats = this.calculateEffectiveStats(creature);
    return stats.health + stats.attack + stats.defense + stats.speed + stats.energy;
  }
}