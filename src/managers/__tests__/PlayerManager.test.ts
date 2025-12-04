import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PlayerManager, CharacterCreationOptions } from '../PlayerManager.js';
import { GameState } from '../../types/index.js';

// Mock the Context and dependencies
const mockContext = {
  userId: 'test-user-123',
  redis: {
    set: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(null),
  }
} as any;

describe('PlayerManager', () => {
  let playerManager: PlayerManager;

  beforeEach(() => {
    vi.clearAllMocks();
    playerManager = new PlayerManager(mockContext);
  });

  describe('initializeNewPlayer', () => {
    it('should create a new player with starter creature', async () => {
      const options: CharacterCreationOptions = {
        starterCreatureType: 'energy'
      };

      const gameSession = await playerManager.initializeNewPlayer('test-user', 'TestPlayer', options);

      expect(gameSession.player.id).toBe('test-user');
      expect(gameSession.player.username).toBe('TestPlayer');
      expect(gameSession.player.level).toBe(1);
      expect(gameSession.player.quantumEnergy).toBe(150);
      expect(gameSession.creatures).toHaveLength(1);
      expect(gameSession.creatures[0].speciesId).toBe('voltaic-spark');
      expect(gameSession.creatures[0].level).toBe(5);
      expect(gameSession.currentSystem).toBe('starter-system');
      expect(gameSession.currentState).toBe(GameState.EXPLORING);
    });

    it('should create different starter creatures based on choice', async () => {
      const energyOptions: CharacterCreationOptions = { starterCreatureType: 'energy' };
      const matterOptions: CharacterCreationOptions = { starterCreatureType: 'matter' };
      const quantumOptions: CharacterCreationOptions = { starterCreatureType: 'quantum' };

      const energySession = await playerManager.initializeNewPlayer('user1', 'Player1', energyOptions);
      const matterSession = await playerManager.initializeNewPlayer('user2', 'Player2', matterOptions);
      const quantumSession = await playerManager.initializeNewPlayer('user3', 'Player3', quantumOptions);

      expect(energySession.creatures[0].speciesId).toBe('voltaic-spark');
      expect(matterSession.creatures[0].speciesId).toBe('crystal-mite');
      expect(quantumSession.creatures[0].speciesId).toBe('void-wisp');
    });

    it('should throw error for invalid starter creature type', async () => {
      const options = { starterCreatureType: 'invalid' as any };

      await expect(
        playerManager.initializeNewPlayer('test-user', 'TestPlayer', options)
      ).rejects.toThrow('Invalid starter creature type: invalid');
    });
  });

  describe('updateQuantumEnergy', () => {
    beforeEach(() => {
      // Mock existing game state
      const mockGameState = {
        player: {
          id: 'test-user',
          username: 'TestPlayer',
          level: 1,
          quantumEnergy: 100,
          discoveredSystems: ['starter-system'],
          createdAt: new Date(),
          lastActive: new Date()
        },
        creatures: [],
        currentSystem: 'starter-system',
        currentState: GameState.EXPLORING,
        lastSaved: new Date(),
        sessionStarted: new Date()
      };

      mockContext.redis.get.mockResolvedValue(JSON.stringify(mockGameState));
    });

    it('should add quantum energy correctly', async () => {
      const newEnergy = await playerManager.updateQuantumEnergy('test-user', 50, 'Test reward');
      expect(newEnergy).toBe(150);
    });

    it('should subtract quantum energy correctly', async () => {
      const newEnergy = await playerManager.updateQuantumEnergy('test-user', -25, 'Test cost');
      expect(newEnergy).toBe(75);
    });

    it('should not allow negative quantum energy', async () => {
      await expect(
        playerManager.updateQuantumEnergy('test-user', -150, 'Too expensive')
      ).rejects.toThrow('Insufficient quantum energy');
    });

    it('should prevent energy from going below zero', async () => {
      await expect(
        playerManager.updateQuantumEnergy('test-user', -200, 'Test')
      ).rejects.toThrow('Insufficient quantum energy');
    });
  });

  describe('canAfford', () => {
    beforeEach(() => {
      const mockGameState = {
        player: {
          quantumEnergy: 100
        }
      };
      mockContext.redis.get.mockResolvedValue(JSON.stringify(mockGameState));
    });

    it('should return true when player can afford cost', async () => {
      const canAfford = await playerManager.canAfford('test-user', 50);
      expect(canAfford).toBe(true);
    });

    it('should return false when player cannot afford cost', async () => {
      const canAfford = await playerManager.canAfford('test-user', 150);
      expect(canAfford).toBe(false);
    });

    it('should return true for exact amount', async () => {
      const canAfford = await playerManager.canAfford('test-user', 100);
      expect(canAfford).toBe(true);
    });
  });

  describe('addDiscoveredSystem', () => {
    beforeEach(() => {
      const mockGameState = {
        player: {
          id: 'test-user',
          username: 'TestPlayer',
          level: 1,
          quantumEnergy: 100,
          discoveredSystems: ['starter-system'],
          createdAt: new Date(),
          lastActive: new Date()
        },
        creatures: [],
        currentSystem: 'starter-system',
        currentState: GameState.EXPLORING,
        lastSaved: new Date(),
        sessionStarted: new Date()
      };
      mockContext.redis.get.mockResolvedValue(JSON.stringify(mockGameState));
    });

    it('should add new system and award discovery bonus', async () => {
      const systems = await playerManager.addDiscoveredSystem('test-user', 'nebula-alpha');
      expect(systems).toContain('nebula-alpha');
      expect(systems).toHaveLength(2);
    });

    it('should not add duplicate systems', async () => {
      const systems = await playerManager.addDiscoveredSystem('test-user', 'starter-system');
      expect(systems).toHaveLength(1);
      expect(systems[0]).toBe('starter-system');
    });
  });
});