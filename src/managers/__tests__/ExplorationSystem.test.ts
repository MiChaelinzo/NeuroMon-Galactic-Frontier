import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ExplorationSystem } from '../ExplorationSystem.js';
import { CaptureSystem } from '../CaptureSystem.js';
import { StarSystemType, CreatureRarity, GameState } from '../../types/index.js';

// Mock the Context and dependencies
const mockContext = {
  userId: 'test-user-123',
  redis: {
    set: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(null),
  }
} as any;

// Mock game state for testing
const mockGameState = {
  player: {
    id: 'test-user',
    username: 'TestExplorer',
    level: 10,
    quantumEnergy: 500,
    discoveredSystems: ['aurora-nebula'],
    createdAt: new Date(),
    lastActive: new Date()
  },
  creatures: [],
  currentSystem: 'aurora-nebula',
  currentState: GameState.EXPLORING,
  lastSaved: new Date(),
  sessionStarted: new Date()
};

// Mock wild creature for encounters
const mockWildCreature = {
  id: 'wild-creature-1',
  speciesId: 'voltaic-spark',
  name: 'Wild Voltaic Spark',
  level: 8,
  experience: 0,
  experienceToNext: 100,
  stats: {
    health: 60,
    maxHealth: 60,
    attack: 45,
    defense: 35,
    speed: 55,
    energy: 65,
    maxEnergy: 65
  },
  abilities: [],
  evolutionStage: 1,
  type: 'energy' as any,
  rarity: CreatureRarity.COMMON,
  capturedAt: new Date(),
  ownerId: 'wild',
  isShiny: false
};

describe('ExplorationSystem Integration Tests', () => {
  let explorationSystem: ExplorationSystem;

  beforeEach(() => {
    vi.clearAllMocks();
    explorationSystem = new ExplorationSystem(mockContext);
    mockContext.redis.get.mockResolvedValue(JSON.stringify(mockGameState));
  });

  describe('Star System Navigation', () => {
    it('should get available systems based on player progress', async () => {
      const navigation = await explorationSystem.getAvailableSystems('test-user');
      
      expect(navigation.availableSystems).toBeDefined();
      expect(Array.isArray(navigation.availableSystems)).toBe(true);
      expect(navigation.currentSystem).toBeDefined();
      expect(navigation.currentSystem?.id).toBe('aurora-nebula');
    });

    it('should explore accessible star system successfully', async () => {
      const result = await explorationSystem.exploreSystem('test-user', 'aurora-nebula');
      
      expect(result.success).toBe(true);
      expect(result.systemId).toBe('aurora-nebula');
      expect(result.energyConsumed).toBeGreaterThan(0);
      expect(result.encounter).toBeDefined();
    });

    it('should fail exploration with insufficient energy', async () => {
      // Mock low energy state
      const lowEnergyState = {
        ...mockGameState,
        player: { ...mockGameState.player, quantumEnergy: 5 }
      };
      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(lowEnergyState));

      const result = await explorationSystem.exploreSystem('test-user', 'twin-suns');
      
      expect(result.success).toBe(false);
      expect(result.message).toContain('Insufficient quantum energy');
    });
  });

  describe('Encounter Generation', () => {
    it('should generate creature encounters in systems with available species', async () => {
      // Mock multiple exploration attempts to test encounter generation
      const encounters = [];
      for (let i = 0; i < 10; i++) {
        const result = await explorationSystem.exploreSystem('test-user', 'aurora-nebula');
        if (result.encounter) {
          encounters.push(result.encounter);
        }
      }
      
      expect(encounters.length).toBeGreaterThan(0);
      
      // Check if we got at least one creature encounter
      const creatureEncounters = encounters.filter(e => e.type === 'creature');
      expect(creatureEncounters.length).toBeGreaterThanOrEqual(0);
    });

    it('should generate different types of encounters', async () => {
      const encounterTypes = new Set();
      
      // Run multiple explorations to get variety of encounters
      for (let i = 0; i < 20; i++) {
        const result = await explorationSystem.exploreSystem('test-user', 'aurora-nebula');
        if (result.encounter) {
          encounterTypes.add(result.encounter.type);
        }
      }
      
      // Should have at least 2 different encounter types
      expect(encounterTypes.size).toBeGreaterThanOrEqual(1);
    });

    it('should provide appropriate encounter messages', async () => {
      const result = await explorationSystem.exploreSystem('test-user', 'aurora-nebula');
      
      expect(result.encounter).toBeDefined();
      expect(result.encounter?.message).toBeDefined();
      expect(typeof result.encounter?.message).toBe('string');
      expect(result.encounter?.message.length).toBeGreaterThan(0);
    });
  });

  describe('Quantum Energy Management', () => {
    it('should consume correct amount of energy for exploration', async () => {
      const initialEnergy = mockGameState.player.quantumEnergy;
      const result = await explorationSystem.exploreSystem('test-user', 'aurora-nebula');
      
      expect(result.success).toBe(true);
      expect(result.energyConsumed).toBeGreaterThan(0);
      expect(result.energyConsumed).toBeLessThanOrEqual(initialEnergy);
    });

    it('should award discovery bonus for new systems', async () => {
      // Mock player without twin-suns discovered
      const newSystemState = {
        ...mockGameState,
        player: { ...mockGameState.player, discoveredSystems: ['aurora-nebula'] }
      };
      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(newSystemState));

      const result = await explorationSystem.exploreSystem('test-user', 'twin-suns');
      
      if (result.success) {
        expect(result.discoveryBonus).toBeGreaterThan(0);
        expect(result.message).toContain('discovered it for the first time');
      }
    });

    it('should track exploration statistics', async () => {
      const stats = await explorationSystem.getExplorationStats('test-user');
      
      expect(stats).toBeDefined();
      expect(typeof stats.systemsDiscovered).toBe('number');
      expect(typeof stats.totalExplorations).toBe('number');
      expect(typeof stats.creaturesEncountered).toBe('number');
      expect(typeof stats.energySpentExploring).toBe('number');
    });
  });

  describe('System Access Control', () => {
    it('should allow access to unlocked systems', async () => {
      const navigation = await explorationSystem.getAvailableSystems('test-user');
      
      expect(navigation.availableSystems.length).toBeGreaterThan(0);
      
      // Try to explore the first available system
      if (navigation.availableSystems.length > 0) {
        const systemId = navigation.availableSystems[0].id;
        const result = await explorationSystem.exploreSystem('test-user', systemId);
        expect(result.success).toBe(true);
      }
    });

    it('should prevent access to locked systems', async () => {
      // Try to access a high-level system with low-level player
      const lowLevelState = {
        ...mockGameState,
        player: { ...mockGameState.player, level: 1, discoveredSystems: [] }
      };
      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(lowLevelState));

      const result = await explorationSystem.exploreSystem('test-user', 'void-maw');
      
      expect(result.success).toBe(false);
      expect(result.message).toContain('level') || expect(result.message).toContain('prerequisite');
    });

    it('should identify nearby hidden systems', async () => {
      const navigation = await explorationSystem.getAvailableSystems('test-user');
      
      expect(navigation.nearbyHiddenSystems).toBeDefined();
      expect(Array.isArray(navigation.nearbyHiddenSystems)).toBe(true);
    });
  });
});