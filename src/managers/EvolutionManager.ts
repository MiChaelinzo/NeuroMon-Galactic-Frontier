import { Context } from '@devvit/public-api';
import { Creature, CreatureStats } from '../types/index.js';
import { StorageManager } from '../utils/storage.js';
import { CreatureManager } from './CreatureManager.js';
import { CREATURE_SPECIES, CreatureSpecies } from '../data/creatureSpecies.js';
import { ErrorHandler } from '../utils/errorHandler.js';

export interface EvolutionRequirement {
  level: number;
  experience: number;
  materials: Record<string, number>;
}

export interface EvolutionResult {
  success: boolean;
  evolvedCreature?: Creature;
  error?: string;
  materialsUsed: Record<string, number>;
}

export interface EvolutionPath {
  currentStage: number;
  nextEvolution?: {
    speciesId: string;
    speciesName: string;
    requirements: EvolutionRequirement;
  };
  evolutionTree: Array<{
    stage: number;
    speciesId: string;
    speciesName: string;
    unlocked: boolean;
  }>;
}

export interface PlayerMaterials {
  [materialId: string]: number;
}

export class EvolutionManager {
  private context: Context;
  private storageManager: StorageManager;
  private creatureManager: CreatureManager;

  constructor(context: Context) {
    this.context = context;
    this.storageManager = new StorageManager(context);
    this.creatureManager = new CreatureManager(context);
  }

  /**
   * Check if a creature can evolve
   */
  async canEvolve(userId: string, creatureId: string): Promise<boolean> {
    try {
      const creature = await this.creatureManager.getCreature(userId, creatureId);
      if (!creature) {
        return false;
      }

      const species = CREATURE_SPECIES[creature.speciesId];
      if (!species) {
        return false;
      }

      // Find next evolution stage (species evolution tree stages start at 1, creature starts at stage 1)
      const nextEvolution = species.evolutionTree.find(
        evo => evo.stage === creature.evolutionStage
      );

      if (!nextEvolution || !nextEvolution.evolvesTo) {
        return false;
      }

      // Check level requirement
      if (creature.level < nextEvolution.requirements.level) {
        return false;
      }

      // Check experience requirement
      if (creature.experience < nextEvolution.requirements.level * 100) {
        return false;
      }

      // Check material requirements
      const playerMaterials = await this.getPlayerMaterials(userId);
      for (const [materialId, required] of Object.entries(nextEvolution.requirements.materials)) {
        if ((playerMaterials[materialId] || 0) < required) {
          return false;
        }
      }

      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get evolution requirements for a creature
   */
  async getEvolutionRequirements(userId: string, creatureId: string): Promise<EvolutionRequirement | null> {
    try {
      const creature = await this.creatureManager.getCreature(userId, creatureId);
      if (!creature) {
        return null;
      }

      const species = CREATURE_SPECIES[creature.speciesId];
      if (!species) {
        return null;
      }

      const nextEvolution = species.evolutionTree.find(
        evo => evo.stage === creature.evolutionStage
      );

      if (!nextEvolution) {
        return null;
      }

      return {
        level: nextEvolution.requirements.level,
        experience: nextEvolution.requirements.level * 100,
        materials: nextEvolution.requirements.materials
      };
    } catch (error) {
      return null;
    }
  }

  /**
   * Evolve a creature
   */
  async evolveCreature(userId: string, creatureId: string): Promise<EvolutionResult> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        return { success: false, error: 'Player not found', materialsUsed: {} };
      }

      const creature = gameState.creatures.find(c => c.id === creatureId);
      if (!creature) {
        return { success: false, error: 'Creature not found', materialsUsed: {} };
      }

      const species = CREATURE_SPECIES[creature.speciesId];
      if (!species) {
        return { success: false, error: 'Species data not found', materialsUsed: {} };
      }

      // Find next evolution
      const nextEvolution = species.evolutionTree.find(
        evo => evo.stage === creature.evolutionStage
      );

      if (!nextEvolution || !nextEvolution.evolvesTo) {
        return { success: false, error: 'No evolution available', materialsUsed: {} };
      }

      // Validate requirements
      const canEvolve = await this.canEvolve(userId, creatureId);
      if (!canEvolve) {
        return { success: false, error: 'Evolution requirements not met', materialsUsed: {} };
      }

      // Get new species data
      const newSpecies = CREATURE_SPECIES[nextEvolution.evolvesTo];
      if (!newSpecies) {
        return { success: false, error: 'Evolution target species not found', materialsUsed: {} };
      }

      // Consume materials
      const materialsUsed = nextEvolution.requirements.materials;
      const consumeResult = await this.consumeMaterials(userId, materialsUsed);
      if (!consumeResult) {
        return { success: false, error: 'Failed to consume materials', materialsUsed: {} };
      }

      // Transform creature
      const evolvedCreature = this.transformCreature(creature, newSpecies);
      
      // Update creature in game state
      const creatureIndex = gameState.creatures.findIndex(c => c.id === creatureId);
      gameState.creatures[creatureIndex] = evolvedCreature;
      gameState.lastSaved = new Date();

      await this.storageManager.saveGameState(userId, gameState);

      console.log(`Evolved creature ${creature.name} to ${evolvedCreature.name} for player ${userId}`);

      return {
        success: true,
        evolvedCreature,
        materialsUsed
      };
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      return { 
        success: false, 
        error: ErrorHandler.getUserMessage(gameError), 
        materialsUsed: {} 
      };
    }
  }

  /**
   * Get evolution path for a creature
   */
  async getEvolutionPath(userId: string, creatureId: string): Promise<EvolutionPath | null> {
    try {
      const creature = await this.creatureManager.getCreature(userId, creatureId);
      if (!creature) {
        return null;
      }

      const species = CREATURE_SPECIES[creature.speciesId];
      if (!species) {
        return null;
      }

      // Build evolution tree
      const evolutionTree: EvolutionPath['evolutionTree'] = [];
      let currentSpecies = species;
      let currentStage = creature.evolutionStage;

      // Add current creature to tree
      evolutionTree.push({
        stage: currentStage,
        speciesId: currentSpecies.id,
        speciesName: currentSpecies.name,
        unlocked: true
      });

      // Find all possible evolutions
      while (true) {
        const nextEvolution = currentSpecies.evolutionTree.find(
          evo => evo.stage === currentStage
        );

        if (!nextEvolution || !nextEvolution.evolvesTo) {
          break;
        }

        const nextSpecies = CREATURE_SPECIES[nextEvolution.evolvesTo];
        if (!nextSpecies) {
          break;
        }

        const unlocked = creature.evolutionStage > currentStage;
        evolutionTree.push({
          stage: currentStage + 1,
          speciesId: nextSpecies.id,
          speciesName: nextSpecies.name,
          unlocked
        });

        currentSpecies = nextSpecies;
        currentStage++;
      }

      // Get next evolution info
      let nextEvolution: EvolutionPath['nextEvolution'];
      const nextEvo = species.evolutionTree.find(
        evo => evo.stage === creature.evolutionStage
      );

      if (nextEvo && nextEvo.evolvesTo) {
        const nextSpecies = CREATURE_SPECIES[nextEvo.evolvesTo];
        if (nextSpecies) {
          nextEvolution = {
            speciesId: nextSpecies.id,
            speciesName: nextSpecies.name,
            requirements: {
              level: nextEvo.requirements.level,
              experience: nextEvo.requirements.level * 100,
              materials: nextEvo.requirements.materials
            }
          };
        }
      }

      return {
        currentStage: creature.evolutionStage,
        nextEvolution,
        evolutionTree
      };
    } catch (error) {
      return null;
    }
  }

  /**
   * Add experience to a creature and handle level ups
   */
  async addExperience(userId: string, creatureId: string, experience: number): Promise<boolean> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        return false;
      }

      const creature = gameState.creatures.find(c => c.id === creatureId);
      if (!creature) {
        return false;
      }

      creature.experience += experience;
      
      // Check for level ups
      let levelsGained = 0;
      while (creature.experience >= creature.experienceToNext) {
        creature.experience -= creature.experienceToNext;
        creature.level++;
        levelsGained++;
        
        // Recalculate experience needed for next level
        creature.experienceToNext = Math.floor(100 * Math.pow(1.5, creature.level - 1));
        
        // Increase stats on level up
        this.applyLevelUpStatBonus(creature);
      }

      if (levelsGained > 0) {
        console.log(`Creature ${creature.name} gained ${levelsGained} level(s), now level ${creature.level}`);
      }

      gameState.lastSaved = new Date();
      await this.storageManager.saveGameState(userId, gameState);

      return true;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      return false;
    }
  }

  /**
   * Get player's materials inventory
   */
  async getPlayerMaterials(userId: string): Promise<PlayerMaterials> {
    try {
      const key = `player:${userId}:materials`;
      const materialsData = await this.context.redis.get(key);
      
      if (!materialsData) {
        return {};
      }

      return JSON.parse(materialsData);
    } catch (error) {
      console.error('Failed to load player materials:', error);
      return {};
    }
  }

  /**
   * Add materials to player's inventory
   */
  async addMaterials(userId: string, materials: Record<string, number>): Promise<boolean> {
    try {
      const currentMaterials = await this.getPlayerMaterials(userId);
      
      for (const [materialId, amount] of Object.entries(materials)) {
        currentMaterials[materialId] = (currentMaterials[materialId] || 0) + amount;
      }

      const key = `player:${userId}:materials`;
      await this.context.redis.set(key, JSON.stringify(currentMaterials));
      
      console.log(`Added materials to player ${userId}:`, materials);
      return true;
    } catch (error) {
      console.error('Failed to add materials:', error);
      return false;
    }
  }

  /**
   * Consume materials from player's inventory
   */
  async consumeMaterials(userId: string, materials: Record<string, number>): Promise<boolean> {
    try {
      const currentMaterials = await this.getPlayerMaterials(userId);
      
      // Check if player has enough materials
      for (const [materialId, required] of Object.entries(materials)) {
        if ((currentMaterials[materialId] || 0) < required) {
          return false;
        }
      }

      // Consume materials
      for (const [materialId, amount] of Object.entries(materials)) {
        currentMaterials[materialId] = (currentMaterials[materialId] || 0) - amount;
        if (currentMaterials[materialId] <= 0) {
          delete currentMaterials[materialId];
        }
      }

      const key = `player:${userId}:materials`;
      await this.context.redis.set(key, JSON.stringify(currentMaterials));
      
      console.log(`Consumed materials from player ${userId}:`, materials);
      return true;
    } catch (error) {
      console.error('Failed to consume materials:', error);
      return false;
    }
  }

  /**
   * Private helper methods
   */
  private transformCreature(creature: Creature, newSpecies: CreatureSpecies): Creature {
    // Calculate stat improvements based on evolution
    const statMultiplier = 1.3; // 30% stat increase on evolution
    const shinyBonus = creature.isShiny ? 1.2 : 1.0;

    const newStats: CreatureStats = {
      health: Math.floor(creature.stats.health * statMultiplier * shinyBonus),
      maxHealth: Math.floor(creature.stats.maxHealth * statMultiplier * shinyBonus),
      attack: Math.floor(creature.stats.attack * statMultiplier * shinyBonus),
      defense: Math.floor(creature.stats.defense * statMultiplier * shinyBonus),
      speed: Math.floor(creature.stats.speed * statMultiplier * shinyBonus),
      energy: Math.floor(creature.stats.energy * statMultiplier * shinyBonus),
      maxEnergy: Math.floor(creature.stats.maxEnergy * statMultiplier * shinyBonus)
    };

    // Update evolution requirements for next stage
    const nextEvolution = newSpecies.evolutionTree.find(
      evo => evo.stage === creature.evolutionStage + 2
    );

    const evolutionRequirements = nextEvolution ? {
      level: nextEvolution.requirements.level,
      experience: nextEvolution.requirements.level * 100,
      materials: nextEvolution.requirements.materials
    } : undefined;

    return {
      ...creature,
      speciesId: newSpecies.id,
      name: newSpecies.name,
      stats: newStats,
      abilities: [...newSpecies.abilities],
      evolutionStage: creature.evolutionStage + 1,
      evolutionRequirements,
      type: newSpecies.type,
      rarity: newSpecies.rarity,
      // Keep original capture date and nickname
      nickname: creature.nickname
    };
  }

  private applyLevelUpStatBonus(creature: Creature): void {
    // Small stat increase per level (5% of base stats)
    const bonusMultiplier = 0.05;
    
    creature.stats.health += Math.floor(creature.stats.health * bonusMultiplier);
    creature.stats.maxHealth = creature.stats.health;
    creature.stats.attack += Math.floor(creature.stats.attack * bonusMultiplier);
    creature.stats.defense += Math.floor(creature.stats.defense * bonusMultiplier);
    creature.stats.speed += Math.floor(creature.stats.speed * bonusMultiplier);
    creature.stats.energy += Math.floor(creature.stats.energy * bonusMultiplier);
    creature.stats.maxEnergy = creature.stats.energy;
  }
}