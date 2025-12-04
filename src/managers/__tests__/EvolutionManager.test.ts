import { describe, it, expect, beforeEach, vi } from 'vitest';
import { EvolutionManager } from '../EvolutionManager.js';
import { CreatureType, CreatureRarity, GameState } from '../../types/index.js';

// Mock the Context and dependencies
const mockContext = {
  userId: 'test-user-123',
  redis: {
    set: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(null),
  }
} as any;

// Mock creature ready for evolution
const mockEvolvableCreature = {
  id: 'creature-1',
  speciesId: 'voltaic-spark',
  name: 'Voltaic Spark',
  level: 15,
  experience: 1500,
  experienceToNext: 200,
  stats: {
    health: 70,
    maxHealth: 70,
    attack: 65,
    defense: 45,
    speed: 75,
    energy: 90,
    maxEnergy: 90
  },
  abilities: [],
  evolutionStage: 1,
  evolutionRequirements: {
    level: 15,
    experience: 1500,
    materials: { 'energy-crystal': 3 }
  },
  type: CreatureType.ENERGY,
  rarity: CreatureRarity.COMMON,
  capturedAt: new Date('2024-01-01'),
  ownerId: 'test-user',
  isShiny: false
};

// Mock creature not ready for evolution
const mockLowLevelCreature = {
  id: 'creature-2',
  speciesId: 'crystal-mite',
  name: 'Crystal Mite',
  level: 5,
  experience: 200,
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
  evolutionRequirements: {
    level: 12,
    experience: 1200,
    materials: { 'rare-minerals': 5 }
  },
  type: CreatureType.MATTER,
  rarity: CreatureRarity.COMMON,
  capturedAt: new Date('2024-01-02'),
  ownerId: 'test-user',
  isShiny: false
};

const mockGameState = {
  player: {
    id: 'test-user',
    username: 'TestPlayer',
    level: 20,
    quantumEnergy: 300,
    discoveredSystems: ['starter-system'],
    createdAt: new Date(),
    lastActive: new Date()
  },
  creatures: [mockEvolvableCreature, mockLowLevelCreature],
  currentSystem: 'starter-system',
  currentState: GameState.EXPLORING,
  lastSaved: new Date(),
  sessionStarted: new Date()
};

const mockPlayerMaterials = {
  'energy-crystal': 5,
  'rare-minerals': 3,
  'quantum-essence': 2
};

describe('EvolutionManager', () => {
  let evolutionManager: EvolutionManager;

  beforeEach(() => {
    vi.clearAllMocks();
    evolutionManager = new EvolutionManager(mockContext);
    mockContext.redis.get.mockImplementation((key: string) => {
      if (key.includes('gamestate')) {
        return Promise.resolve(JSON.stringify(mockGameState));
      }
      if (key.includes('materials')) {
        return Promise.resolve(JSON.stringify(mockPlayerMaterials));
      }
      return Promise.resolve(null);
    });
  });

  describe('canEvolve', () => {
    it('should return true for creature meeting all requirements', async () => {
      const canEvolve = await evolutionManager.canEvolve('test-user', 'creature-1');
      expect(canEvolve).toBe(true);
    });

    it('should return false for creature below level requirement', async () => {
      const canEvolve = await evolutionManager.canEvolve('test-user', 'creature-2');
      expect(canEvolve).toBe(false);
    });

    it('should return false when insufficient materials', async () => {
      // Mock insufficient materials
      const insufficientMaterials = { 'energy-crystal': 1 };
      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('gamestate')) {
          return Promise.resolve(JSON.stringify(mockGameState));
        }
        if (key.includes('materials')) {
          return Promise.resolve(JSON.stringify(insufficientMaterials));
        }
        return Promise.resolve(null);
      });

      const canEvolve = await evolutionManager.canEvolve('test-user', 'creature-1');
      expect(canEvolve).toBe(false);
    });

    it('should return false for non-existent creature', async () => {
      const canEvolve = await evolutionManager.canEvolve('test-user', 'non-existent');
      expect(canEvolve).toBe(false);
    });
  });

  describe('getEvolutionRequirements', () => {
    it('should return correct evolution requirements', async () => {
      const requirements = await evolutionManager.getEvolutionRequirements('test-user', 'creature-1');
      
      expect(requirements).toBeTruthy();
      expect(requirements?.level).toBe(15);
      expect(requirements?.experience).toBe(1500);
      expect(requirements?.materials).toEqual({ 'energy-crystal': 3 });
    });

    it('should return null for creature with no evolution', async () => {
      // Mock creature at max evolution stage
      const maxEvolvedCreature = {
        ...mockEvolvableCreature,
        evolutionStage: 3,
        speciesId: 'stellar-phoenix'
      };
      
      const maxEvolvedGameState = {
        ...mockGameState,
        creatures: [maxEvolvedCreature]
      };

      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('gamestate')) {
          return Promise.resolve(JSON.stringify(maxEvolvedGameState));
        }
        return Promise.resolve(null);
      });

      const requirements = await evolutionManager.getEvolutionRequirements('test-user', 'creature-1');
      expect(requirements).toBeNull();
    });

    it('should return null for non-existent creature', async () => {
      const requirements = await evolutionManager.getEvolutionRequirements('test-user', 'non-existent');
      expect(requirements).toBeNull();
    });
  });

  describe('evolveCreature', () => {
    it('should successfully evolve creature meeting requirements', async () => {
      const result = await evolutionManager.evolveCreature('test-user', 'creature-1');
      
      expect(result.success).toBe(true);
      expect(result.evolvedCreature).toBeTruthy();
      expect(result.evolvedCreature?.speciesId).toBe('plasma-storm');
      expect(result.evolvedCreature?.evolutionStage).toBe(2);
      expect(result.evolvedCreature?.name).toBe('Plasma Storm');
      expect(result.materialsUsed).toEqual({ 'energy-crystal': 3 });
      
      // Stats should be improved
      expect(result.evolvedCreature?.stats.health).toBeGreaterThan(mockEvolvableCreature.stats.health);
      expect(result.evolvedCreature?.stats.attack).toBeGreaterThan(mockEvolvableCreature.stats.attack);
    });

    it('should fail evolution when requirements not met', async () => {
      const result = await evolutionManager.evolveCreature('test-user', 'creature-2');
      
      expect(result.success).toBe(false);
      expect(result.error).toBe('Evolution requirements not met');
      expect(result.evolvedCreature).toBeUndefined();
    });

    it('should fail evolution when insufficient materials', async () => {
      const insufficientMaterials = { 'energy-crystal': 1 };
      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('gamestate')) {
          return Promise.resolve(JSON.stringify(mockGameState));
        }
        if (key.includes('materials')) {
          return Promise.resolve(JSON.stringify(insufficientMaterials));
        }
        return Promise.resolve(null);
      });

      const result = await evolutionManager.evolveCreature('test-user', 'creature-1');
      
      expect(result.success).toBe(false);
      expect(result.error).toBe('Evolution requirements not met');
    });

    it('should preserve creature nickname after evolution', async () => {
      const nicknameCreature = {
        ...mockEvolvableCreature,
        nickname: 'Sparky'
      };
      
      const nicknameGameState = {
        ...mockGameState,
        creatures: [nicknameCreature]
      };

      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('gamestate')) {
          return Promise.resolve(JSON.stringify(nicknameGameState));
        }
        if (key.includes('materials')) {
          return Promise.resolve(JSON.stringify(mockPlayerMaterials));
        }
        return Promise.resolve(null);
      });

      const result = await evolutionManager.evolveCreature('test-user', 'creature-1');
      
      expect(result.success).toBe(true);
      expect(result.evolvedCreature?.nickname).toBe('Sparky');
    });
  });

  describe('getEvolutionPath', () => {
    it('should return complete evolution path', async () => {
      const path = await evolutionManager.getEvolutionPath('test-user', 'creature-1');
      
      expect(path).toBeTruthy();
      expect(path?.currentStage).toBe(1);
      expect(path?.nextEvolution).toBeTruthy();
      expect(path?.nextEvolution?.speciesId).toBe('plasma-storm');
      expect(path?.evolutionTree).toHaveLength(2); // voltaic-spark -> plasma-storm
      expect(path?.evolutionTree[0].unlocked).toBe(true);
      expect(path?.evolutionTree[1].unlocked).toBe(false);
    });

    it('should return null for non-existent creature', async () => {
      const path = await evolutionManager.getEvolutionPath('test-user', 'non-existent');
      expect(path).toBeNull();
    });
  });

  describe('addExperience', () => {
    it('should add experience without level up', async () => {
      const result = await evolutionManager.addExperience('test-user', 'creature-2', 50);
      expect(result).toBe(true);
      expect(mockContext.redis.set).toHaveBeenCalled();
    });

    it('should handle level up when enough experience gained', async () => {
      // Add enough experience to trigger level up
      const result = await evolutionManager.addExperience('test-user', 'creature-2', 500);
      expect(result).toBe(true);
      expect(mockContext.redis.set).toHaveBeenCalled();
    });

    it('should return false for non-existent creature', async () => {
      const result = await evolutionManager.addExperience('test-user', 'non-existent', 100);
      expect(result).toBe(false);
    });
  });

  describe('getPlayerMaterials', () => {
    it('should return player materials inventory', async () => {
      const materials = await evolutionManager.getPlayerMaterials('test-user');
      
      expect(materials).toEqual(mockPlayerMaterials);
      expect(materials['energy-crystal']).toBe(5);
      expect(materials['rare-minerals']).toBe(3);
    });

    it('should return empty object for new player', async () => {
      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('materials')) {
          return Promise.resolve(null);
        }
        return Promise.resolve(JSON.stringify(mockGameState));
      });

      const materials = await evolutionManager.getPlayerMaterials('test-user');
      expect(materials).toEqual({});
    });
  });

  describe('addMaterials', () => {
    it('should add materials to player inventory', async () => {
      const newMaterials = { 'energy-crystal': 2, 'void-crystal': 1 };
      const result = await evolutionManager.addMaterials('test-user', newMaterials);
      
      expect(result).toBe(true);
      expect(mockContext.redis.set).toHaveBeenCalled();
    });

    it('should handle adding new material types', async () => {
      const newMaterials = { 'new-material': 5 };
      const result = await evolutionManager.addMaterials('test-user', newMaterials);
      
      expect(result).toBe(true);
    });
  });

  describe('consumeMaterials', () => {
    it('should consume materials when player has enough', async () => {
      const materialsToConsume = { 'energy-crystal': 2, 'rare-minerals': 1 };
      const result = await evolutionManager.consumeMaterials('test-user', materialsToConsume);
      
      expect(result).toBe(true);
      expect(mockContext.redis.set).toHaveBeenCalled();
    });

    it('should fail when player has insufficient materials', async () => {
      const materialsToConsume = { 'energy-crystal': 10 }; // More than available
      const result = await evolutionManager.consumeMaterials('test-user', materialsToConsume);
      
      expect(result).toBe(false);
    });

    it('should fail when player does not have required material type', async () => {
      const materialsToConsume = { 'non-existent-material': 1 };
      const result = await evolutionManager.consumeMaterials('test-user', materialsToConsume);
      
      expect(result).toBe(false);
    });
  });
});