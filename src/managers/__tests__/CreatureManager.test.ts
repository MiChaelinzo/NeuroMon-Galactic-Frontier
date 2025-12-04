import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CreatureManager, CreatureFilterOptions, CreatureSortOptions } from '../CreatureManager.js';
import { CreatureType, CreatureRarity, GameState } from '../../types/index.js';

// Mock the Context and dependencies
const mockContext = {
  userId: 'test-user-123',
  redis: {
    set: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(null),
  }
} as any;

// Mock creature data for testing
const mockCreature1 = {
  id: 'creature-1',
  speciesId: 'voltaic-spark',
  name: 'Voltaic Spark',
  level: 5,
  experience: 150,
  experienceToNext: 200,
  stats: {
    health: 50,
    maxHealth: 50,
    attack: 40,
    defense: 30,
    speed: 60,
    energy: 70,
    maxEnergy: 70
  },
  abilities: [],
  evolutionStage: 1,
  type: CreatureType.ENERGY,
  rarity: CreatureRarity.COMMON,
  capturedAt: new Date('2024-01-01'),
  ownerId: 'test-user',
  isShiny: false,
  nickname: 'Sparky'
};

const mockCreature2 = {
  id: 'creature-2',
  speciesId: 'crystal-mite',
  name: 'Crystal Mite',
  level: 3,
  experience: 80,
  experienceToNext: 150,
  stats: {
    health: 65,
    maxHealth: 65,
    attack: 25,
    defense: 50,
    speed: 35,
    energy: 45,
    maxEnergy: 45
  },
  abilities: [],
  evolutionStage: 1,
  type: CreatureType.MATTER,
  rarity: CreatureRarity.COMMON,
  capturedAt: new Date('2024-01-02'),
  ownerId: 'test-user',
  isShiny: true
};

const mockGameState = {
  player: {
    id: 'test-user',
    username: 'TestPlayer',
    level: 10,
    quantumEnergy: 200,
    discoveredSystems: ['starter-system'],
    createdAt: new Date(),
    lastActive: new Date()
  },
  creatures: [mockCreature1, mockCreature2],
  currentSystem: 'starter-system',
  currentState: GameState.EXPLORING,
  lastSaved: new Date(),
  sessionStarted: new Date()
};

describe('CreatureManager', () => {
  let creatureManager: CreatureManager;

  beforeEach(() => {
    vi.clearAllMocks();
    creatureManager = new CreatureManager(mockContext);
    mockContext.redis.get.mockResolvedValue(JSON.stringify(mockGameState));
  });

  describe('getPlayerCreatures', () => {
    it('should return all creatures when no filters applied', async () => {
      const creatures = await creatureManager.getPlayerCreatures('test-user');
      expect(creatures).toHaveLength(2);
      expect(creatures[0].id).toBe('creature-1');
      expect(creatures[1].id).toBe('creature-2');
    });

    it('should filter creatures by type', async () => {
      const filters: CreatureFilterOptions = { type: CreatureType.ENERGY };
      const creatures = await creatureManager.getPlayerCreatures('test-user', filters);
      
      expect(creatures).toHaveLength(1);
      expect(creatures[0].type).toBe(CreatureType.ENERGY);
    });

    it('should filter creatures by rarity', async () => {
      const filters: CreatureFilterOptions = { rarity: CreatureRarity.COMMON };
      const creatures = await creatureManager.getPlayerCreatures('test-user', filters);
      
      expect(creatures).toHaveLength(2);
      creatures.forEach(creature => {
        expect(creature.rarity).toBe(CreatureRarity.COMMON);
      });
    });

    it('should filter creatures by level range', async () => {
      const filters: CreatureFilterOptions = { minLevel: 4, maxLevel: 6 };
      const creatures = await creatureManager.getPlayerCreatures('test-user', filters);
      
      expect(creatures).toHaveLength(1);
      expect(creatures[0].level).toBe(5);
    });

    it('should filter creatures by shiny status', async () => {
      const filters: CreatureFilterOptions = { isShiny: true };
      const creatures = await creatureManager.getPlayerCreatures('test-user', filters);
      
      expect(creatures).toHaveLength(1);
      expect(creatures[0].isShiny).toBe(true);
    });

    it('should filter creatures by nickname presence', async () => {
      const filters: CreatureFilterOptions = { hasNickname: true };
      const creatures = await creatureManager.getPlayerCreatures('test-user', filters);
      
      expect(creatures).toHaveLength(1);
      expect(creatures[0].nickname).toBe('Sparky');
    });

    it('should sort creatures by level ascending', async () => {
      const sort: CreatureSortOptions = { sortBy: 'level', sortOrder: 'asc' };
      const creatures = await creatureManager.getPlayerCreatures('test-user', undefined, sort);
      
      expect(creatures[0].level).toBe(3);
      expect(creatures[1].level).toBe(5);
    });

    it('should sort creatures by level descending', async () => {
      const sort: CreatureSortOptions = { sortBy: 'level', sortOrder: 'desc' };
      const creatures = await creatureManager.getPlayerCreatures('test-user', undefined, sort);
      
      expect(creatures[0].level).toBe(5);
      expect(creatures[1].level).toBe(3);
    });

    it('should sort creatures by capture date', async () => {
      const sort: CreatureSortOptions = { sortBy: 'capturedAt', sortOrder: 'asc' };
      const creatures = await creatureManager.getPlayerCreatures('test-user', undefined, sort);
      
      expect(creatures[0].capturedAt.getTime()).toBeLessThan(creatures[1].capturedAt.getTime());
    });
  });

  describe('getCreature', () => {
    it('should return specific creature by ID', async () => {
      const creature = await creatureManager.getCreature('test-user', 'creature-1');
      
      expect(creature).toBeTruthy();
      expect(creature?.id).toBe('creature-1');
      expect(creature?.name).toBe('Voltaic Spark');
    });

    it('should return null for non-existent creature', async () => {
      const creature = await creatureManager.getCreature('test-user', 'non-existent');
      expect(creature).toBeNull();
    });

    it('should return null for non-existent player', async () => {
      mockContext.redis.get.mockResolvedValueOnce(null);
      const creature = await creatureManager.getCreature('non-existent-user', 'creature-1');
      expect(creature).toBeNull();
    });
  });

  describe('addCreature', () => {
    it('should add new creature to player collection', async () => {
      const newCreature = {
        ...mockCreature1,
        id: 'creature-3',
        name: 'New Creature'
      };

      const result = await creatureManager.addCreature('test-user', newCreature);
      expect(result).toBe(true);
      expect(mockContext.redis.set).toHaveBeenCalled();
    });

    it('should reject creature with wrong owner', async () => {
      const wrongOwnerCreature = {
        ...mockCreature1,
        id: 'creature-3',
        ownerId: 'different-user'
      };

      await expect(
        creatureManager.addCreature('test-user', wrongOwnerCreature)
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });

    it('should reject duplicate creature ID', async () => {
      await expect(
        creatureManager.addCreature('test-user', mockCreature1)
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });
  });

  describe('removeCreature', () => {
    it('should remove creature from collection', async () => {
      const result = await creatureManager.removeCreature('test-user', 'creature-1');
      expect(result).toBe(true);
      expect(mockContext.redis.set).toHaveBeenCalled();
    });

    it('should not allow removing last creature', async () => {
      // Mock game state with only one creature
      const singleCreatureState = {
        ...mockGameState,
        creatures: [mockCreature1]
      };
      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(singleCreatureState));

      await expect(
        creatureManager.removeCreature('test-user', 'creature-1')
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });

    it('should throw error for non-existent creature', async () => {
      await expect(
        creatureManager.removeCreature('test-user', 'non-existent')
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });
  });

  describe('setCreatureNickname', () => {
    it('should set creature nickname', async () => {
      const result = await creatureManager.setCreatureNickname('test-user', 'creature-1', 'NewName');
      expect(result).toBe(true);
      expect(mockContext.redis.set).toHaveBeenCalled();
    });

    it('should clear nickname when empty string provided', async () => {
      const result = await creatureManager.setCreatureNickname('test-user', 'creature-1', '');
      expect(result).toBe(true);
    });

    it('should reject nickname longer than 20 characters', async () => {
      const longNickname = 'This nickname is way too long';
      
      await expect(
        creatureManager.setCreatureNickname('test-user', 'creature-1', longNickname)
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });

    it('should throw error for non-existent creature', async () => {
      await expect(
        creatureManager.setCreatureNickname('test-user', 'non-existent', 'Name')
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });
  });

  describe('calculateEffectiveStats', () => {
    it('should calculate stats with level and shiny bonuses', () => {
      const effectiveStats = creatureManager.calculateEffectiveStats(mockCreature2);
      
      // Level 3 creature with shiny bonus should have higher stats
      expect(effectiveStats.health).toBeGreaterThan(mockCreature2.stats.health);
      expect(effectiveStats.attack).toBeGreaterThan(mockCreature2.stats.attack);
    });

    it('should handle non-shiny creatures correctly', () => {
      const effectiveStats = creatureManager.calculateEffectiveStats(mockCreature1);
      
      // Level 5 creature should have level bonus but no shiny bonus
      expect(effectiveStats.health).toBeGreaterThan(mockCreature1.stats.health);
    });
  });

  describe('healCreature', () => {
    it('should restore creature to full health and energy', async () => {
      // Mock damaged creature
      const damagedCreature = {
        ...mockCreature1,
        stats: {
          ...mockCreature1.stats,
          health: 25, // Half health
          energy: 35  // Half energy
        }
      };
      
      const damagedGameState = {
        ...mockGameState,
        creatures: [damagedCreature, mockCreature2]
      };
      
      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(damagedGameState));

      const result = await creatureManager.healCreature('test-user', 'creature-1');
      expect(result).toBe(true);
      expect(mockContext.redis.set).toHaveBeenCalled();
    });
  });

  describe('getInventoryStats', () => {
    it('should calculate correct inventory statistics', async () => {
      const stats = await creatureManager.getInventoryStats('test-user');
      
      expect(stats.totalCreatures).toBe(2);
      expect(stats.creaturesByType[CreatureType.ENERGY]).toBe(1);
      expect(stats.creaturesByType[CreatureType.MATTER]).toBe(1);
      expect(stats.creaturesByRarity[CreatureRarity.COMMON]).toBe(2);
      expect(stats.shinyCount).toBe(1);
      expect(stats.uniqueSpecies).toBe(2);
      expect(stats.averageLevel).toBe(4); // (5 + 3) / 2 = 4
    });

    it('should handle empty collection', async () => {
      const emptyGameState = {
        ...mockGameState,
        creatures: []
      };
      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(emptyGameState));

      const stats = await creatureManager.getInventoryStats('test-user');
      
      expect(stats.totalCreatures).toBe(0);
      expect(stats.averageLevel).toBe(0);
      expect(stats.shinyCount).toBe(0);
      expect(stats.uniqueSpecies).toBe(0);
    });
  });

  describe('getCreaturesBySpecies', () => {
    it('should return creatures of specific species', async () => {
      const creatures = await creatureManager.getCreaturesBySpecies('test-user', 'voltaic-spark');
      
      expect(creatures).toHaveLength(1);
      expect(creatures[0].speciesId).toBe('voltaic-spark');
    });

    it('should return empty array for non-owned species', async () => {
      const creatures = await creatureManager.getCreaturesBySpecies('test-user', 'non-existent-species');
      expect(creatures).toHaveLength(0);
    });
  });

  describe('hasSpecies', () => {
    it('should return true for owned species', async () => {
      const hasSpecies = await creatureManager.hasSpecies('test-user', 'voltaic-spark');
      expect(hasSpecies).toBe(true);
    });

    it('should return false for non-owned species', async () => {
      const hasSpecies = await creatureManager.hasSpecies('test-user', 'non-existent-species');
      expect(hasSpecies).toBe(false);
    });
  });

  describe('getStrongestCreature', () => {
    it('should return creature with highest total stats', async () => {
      const strongest = await creatureManager.getStrongestCreature('test-user');
      
      expect(strongest).toBeTruthy();
      // Should be the creature with higher total effective stats
      expect(strongest?.id).toBeDefined();
    });

    it('should return null for empty collection', async () => {
      const emptyGameState = {
        ...mockGameState,
        creatures: []
      };
      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(emptyGameState));

      const strongest = await creatureManager.getStrongestCreature('test-user');
      expect(strongest).toBeNull();
    });
  });
});