import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CaptureSystem } from '../CaptureSystem.js';
import { CreatureRarity, GameState } from '../../types/index.js';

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
    username: 'TestCapturer',
    level: 15,
    quantumEnergy: 300,
    discoveredSystems: ['aurora-nebula', 'twin-suns'],
    createdAt: new Date(),
    lastActive: new Date()
  },
  creatures: [],
  currentSystem: 'aurora-nebula',
  currentState: GameState.EXPLORING,
  lastSaved: new Date(),
  sessionStarted: new Date()
};

// Mock wild creatures for capture testing
const mockCommonCreature = {
  id: 'wild-common-1',
  speciesId: 'voltaic-spark',
  name: 'Wild Voltaic Spark',
  level: 10,
  experience: 0,
  experienceToNext: 100,
  stats: {
    health: 55,
    maxHealth: 55,
    attack: 40,
    defense: 30,
    speed: 50,
    energy: 60,
    maxEnergy: 60
  },
  abilities: [],
  evolutionStage: 1,
  type: 'energy' as any,
  rarity: CreatureRarity.COMMON,
  capturedAt: new Date(),
  ownerId: 'wild',
  isShiny: false
};

const mockRareCreature = {
  ...mockCommonCreature,
  id: 'wild-rare-1',
  name: 'Wild Rare Creature',
  rarity: CreatureRarity.RARE,
  level: 12,
  isShiny: true
};

describe('CaptureSystem Integration Tests', () => {
  let captureSystem: CaptureSystem;

  beforeEach(() => {
    vi.clearAllMocks();
    captureSystem = new CaptureSystem(mockContext);
    mockContext.redis.get.mockResolvedValue(JSON.stringify(mockGameState));
  });

  describe('Capture Session Management', () => {
    it('should initiate capture session for wild creature', async () => {
      const session = await captureSystem.initiateCaptureSession(
        'test-user', 
        mockCommonCreature, 
        'aurora-nebula'
      );
      
      expect(session).toBeDefined();
      expect(session.playerId).toBe('test-user');
      expect(session.creature.id).toBe(mockCommonCreature.id);
      expect(session.isActive).toBe(true);
      expect(session.attemptsUsed).toBe(0);
      expect(session.maxAttempts).toBeGreaterThan(0);
    });

    it('should prevent multiple active capture sessions', async () => {
      // Start first session
      await captureSystem.initiateCaptureSession('test-user', mockCommonCreature, 'aurora-nebula');
      
      // Try to start second session
      await expect(
        captureSystem.initiateCaptureSession('test-user', mockRareCreature, 'aurora-nebula')
      ).rejects.toThrow('already have an active capture session');
    });

    it('should allow abandoning capture session', async () => {
      await captureSystem.initiateCaptureSession('test-user', mockCommonCreature, 'aurora-nebula');
      
      const abandoned = await captureSystem.abandonCaptureSession('test-user');
      expect(abandoned).toBe(true);
      
      const session = captureSystem.getCaptureSession('test-user');
      expect(session).toBeNull();
    });
  });

  describe('Neural Link Attempts', () => {
    it('should calculate appropriate capture rates for different rarities', async () => {
      // Test common creature
      await captureSystem.initiateCaptureSession('test-user', mockCommonCreature, 'aurora-nebula');
      let attempt = await captureSystem.attemptNeuralLink('test-user', false);
      
      expect(attempt.linkStrength).toBeGreaterThan(0);
      expect(attempt.linkStrength).toBeLessThanOrEqual(1);
      expect(attempt.energyUsed).toBeGreaterThan(0);
      
      // Abandon session for next test
      await captureSystem.abandonCaptureSession('test-user');
      
      // Test rare creature (should have lower capture rate)
      await captureSystem.initiateCaptureSession('test-user', mockRareCreature, 'aurora-nebula');
      attempt = await captureSystem.attemptNeuralLink('test-user', false);
      
      expect(attempt.linkStrength).toBeGreaterThan(0);
      expect(attempt.linkStrength).toBeLessThan(0.8); // Should be harder than common
    });

    it('should consume quantum energy for capture attempts', async () => {
      await captureSystem.initiateCaptureSession('test-user', mockCommonCreature, 'aurora-nebula');
      
      const attempt = await captureSystem.attemptNeuralLink('test-user', false);
      
      expect(attempt.energyUsed).toBeGreaterThan(0);
      expect(attempt.attemptsUsed).toBe(1);
    });

    it('should fail when insufficient energy', async () => {
      // Mock low energy state for all subsequent calls
      const lowEnergyState = {
        ...mockGameState,
        player: { ...mockGameState.player, quantumEnergy: 5 }
      };
      
      // First call for initiateCaptureSession
      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(mockGameState));
      // Second call for attemptNeuralLink
      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(lowEnergyState));
      
      await captureSystem.initiateCaptureSession('test-user', mockCommonCreature, 'aurora-nebula');
      
      const attempt = await captureSystem.attemptNeuralLink('test-user', false);
      
      expect(attempt.success).toBe(false);
      expect(attempt.energyUsed).toBe(0);
      expect(attempt.message).toContain('Insufficient quantum energy');
    });

    it('should increase bonding progress on failed attempts', async () => {
      await captureSystem.initiateCaptureSession('test-user', mockCommonCreature, 'aurora-nebula');
      
      // Make multiple attempts to build bonding
      let lastBondingProgress = 0;
      for (let i = 0; i < 3; i++) {
        const attempt = await captureSystem.attemptNeuralLink('test-user', false);
        
        if (!attempt.success) {
          expect(attempt.bondingProgress).toBeGreaterThan(lastBondingProgress);
          lastBondingProgress = attempt.bondingProgress;
        } else {
          // If successful, break the loop
          break;
        }
      }
    });

    it('should end session when max attempts reached', async () => {
      // Use a legendary creature to ensure low capture rate
      const legendaryCreature = {
        ...mockCommonCreature,
        rarity: CreatureRarity.LEGENDARY,
        level: 20
      };
      
      await captureSystem.initiateCaptureSession('test-user', legendaryCreature, 'aurora-nebula');
      
      // Keep attempting until max attempts reached
      let attempt;
      do {
        attempt = await captureSystem.attemptNeuralLink('test-user', false);
      } while (attempt.attemptsUsed < attempt.maxAttempts && !attempt.success);
      
      // Session should be ended
      const session = captureSystem.getCaptureSession('test-user');
      if (attempt.attemptsUsed >= attempt.maxAttempts && !attempt.success) {
        expect(session).toBeNull();
        expect(attempt.message).toContain('escaped');
      }
    });

    it('should provide enhanced capture method with higher energy cost', async () => {
      await captureSystem.initiateCaptureSession('test-user', mockCommonCreature, 'aurora-nebula');
      
      const normalAttempt = await captureSystem.attemptNeuralLink('test-user', false);
      await captureSystem.abandonCaptureSession('test-user');
      
      await captureSystem.initiateCaptureSession('test-user', mockCommonCreature, 'aurora-nebula');
      const enhancedAttempt = await captureSystem.attemptNeuralLink('test-user', true);
      
      expect(enhancedAttempt.energyUsed).toBeGreaterThan(normalAttempt.energyUsed);
    });
  });

  describe('Capture Statistics', () => {
    it('should track capture statistics', async () => {
      const stats = await captureSystem.getCaptureStats('test-user');
      
      expect(stats).toBeDefined();
      expect(typeof stats.totalAttempts).toBe('number');
      expect(typeof stats.successfulCaptures).toBe('number');
      expect(typeof stats.successRate).toBe('number');
      expect(typeof stats.energySpentCapturing).toBe('number');
      expect(typeof stats.rareCreaturesCaptured).toBe('number');
      
      expect(stats.successRate).toBeGreaterThanOrEqual(0);
      expect(stats.successRate).toBeLessThanOrEqual(1);
    });

    it('should handle empty capture history', async () => {
      const emptyGameState = {
        ...mockGameState,
        creatures: []
      };
      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(emptyGameState));
      
      const stats = await captureSystem.getCaptureStats('test-user');
      
      expect(stats.successfulCaptures).toBe(0);
      expect(stats.rareCreaturesCaptured).toBe(0);
    });
  });

  describe('Session Cleanup', () => {
    it('should clean up expired sessions', () => {
      // This is a unit test for the cleanup method
      expect(() => captureSystem.cleanupExpiredSessions()).not.toThrow();
    });
  });
});