import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BattleRewardsManager } from '../BattleRewardsManager.js';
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
    health: 100,
    maxHealth: 100,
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
  ownerId: 'winner',
  isShiny: false
};

const mockCreature2 = {
  id: 'creature-2',
  speciesId: 'crystal-mite',
  name: 'Crystal Mite',
  level: 3,
  experience: 80,
  experienceToNext: 150,
  stats: {
    health: 80,
    maxHealth: 80,
    attack: 35,
    defense: 45,
    speed: 40,
    energy: 60,
    maxEnergy: 60
  },
  abilities: [],
  evolutionStage: 1,
  type: CreatureType.MATTER,
  rarity: CreatureRarity.COMMON,
  capturedAt: new Date('2024-01-02'),
  ownerId: 'loser',
  isShiny: false
};

const mockWinnerState = {
  player: {
    id: 'winner',
    username: 'WinnerPlayer',
    level: 10,
    quantumEnergy: 200,
    discoveredSystems: ['starter-system'],
    createdAt: new Date(),
    lastActive: new Date()
  },
  creatures: [mockCreature1],
  currentSystem: 'starter-system',
  currentState: GameState.EXPLORING,
  lastSaved: new Date(),
  sessionStarted: new Date()
};

const mockLoserState = {
  player: {
    id: 'loser',
    username: 'LoserPlayer',
    level: 8,
    quantumEnergy: 150,
    discoveredSystems: ['starter-system'],
    createdAt: new Date(),
    lastActive: new Date()
  },
  creatures: [mockCreature2],
  currentSystem: 'starter-system',
  currentState: GameState.EXPLORING,
  lastSaved: new Date(),
  sessionStarted: new Date()
};

describe('BattleRewardsManager', () => {
  let battleRewardsManager: BattleRewardsManager;

  beforeEach(() => {
    vi.clearAllMocks();
    battleRewardsManager = new BattleRewardsManager(mockContext);
    
    // Setup default mock responses
    mockContext.redis.get.mockImplementation((key: string) => {
      if (key.includes('winner')) {
        return Promise.resolve(JSON.stringify(mockWinnerState));
      } else if (key.includes('loser')) {
        return Promise.resolve(JSON.stringify(mockLoserState));
      } else if (key.includes('battle_history')) {
        return Promise.resolve(null); // No existing history
      } else if (key.includes('battle_rankings')) {
        return Promise.resolve(null); // No existing rankings
      }
      return Promise.resolve(null);
    });
  });

  describe('awardBattleRewards', () => {
    it('should calculate and award appropriate rewards to winner', async () => {
      const rewards = await battleRewardsManager.awardBattleRewards(
        'winner',
        'loser',
        ['creature-1'],
        ['creature-2'],
        180, // 3 minute battle
        'battle-123'
      );

      expect(rewards).toBeDefined();
      expect(rewards.quantumEnergy).toBeGreaterThan(0);
      expect(rewards.experience).toBeGreaterThan(0);
      expect(rewards.materials).toBeDefined();
      expect(rewards.creatureExperience).toBeDefined();
      expect(rewards.creatureExperience['creature-1']).toBeGreaterThan(0);
      expect(mockContext.redis.set).toHaveBeenCalled();
    });

    it('should calculate higher rewards for defeating higher level opponent', async () => {
      // Mock higher level loser
      const highLevelLoserState = {
        ...mockLoserState,
        player: { ...mockLoserState.player, level: 15 }
      };

      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('winner')) {
          return Promise.resolve(JSON.stringify(mockWinnerState));
        } else if (key.includes('loser')) {
          return Promise.resolve(JSON.stringify(highLevelLoserState));
        }
        return Promise.resolve(null);
      });

      const rewards = await battleRewardsManager.awardBattleRewards(
        'winner',
        'loser',
        ['creature-1'],
        ['creature-2'],
        180,
        'battle-123'
      );

      // Should get higher rewards for defeating higher level opponent
      expect(rewards.quantumEnergy).toBeGreaterThan(50);
      expect(rewards.experience).toBeGreaterThan(100);
    });

    it('should give duration bonus for longer battles', async () => {
      const shortBattleRewards = await battleRewardsManager.awardBattleRewards(
        'winner',
        'loser',
        ['creature-1'],
        ['creature-2'],
        60, // 1 minute battle
        'battle-short'
      );

      vi.clearAllMocks();
      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('winner')) {
          return Promise.resolve(JSON.stringify(mockWinnerState));
        } else if (key.includes('loser')) {
          return Promise.resolve(JSON.stringify(mockLoserState));
        }
        return Promise.resolve(null);
      });

      const longBattleRewards = await battleRewardsManager.awardBattleRewards(
        'winner',
        'loser',
        ['creature-1'],
        ['creature-2'],
        360, // 6 minute battle
        'battle-long'
      );

      expect(longBattleRewards.quantumEnergy).toBeGreaterThan(shortBattleRewards.quantumEnergy);
      expect(longBattleRewards.experience).toBeGreaterThan(shortBattleRewards.experience);
    });

    it('should distribute experience among participating creatures', async () => {
      const multiCreatureWinnerState = {
        ...mockWinnerState,
        creatures: [mockCreature1, { ...mockCreature1, id: 'creature-3' }]
      };

      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('winner')) {
          return Promise.resolve(JSON.stringify(multiCreatureWinnerState));
        } else if (key.includes('loser')) {
          return Promise.resolve(JSON.stringify(mockLoserState));
        }
        return Promise.resolve(null);
      });

      const rewards = await battleRewardsManager.awardBattleRewards(
        'winner',
        'loser',
        ['creature-1', 'creature-3'],
        ['creature-2'],
        180,
        'battle-123'
      );

      expect(rewards.creatureExperience['creature-1']).toBeGreaterThan(0);
      expect(rewards.creatureExperience['creature-3']).toBeGreaterThan(0);
      
      // Each creature should get roughly half the total experience
      const totalCreatureExp = rewards.creatureExperience['creature-1'] + rewards.creatureExperience['creature-3'];
      expect(totalCreatureExp).toBeCloseTo(rewards.experience, -10); // Within 10% tolerance
    });

    it('should handle creature level ups', async () => {
      // Mock creature close to leveling up
      const nearLevelUpCreature = {
        ...mockCreature1,
        level: 5,
        experience: 2400, // Close to level 6 requirement
        experienceToNext: 100
      };
      const nearLevelUpState = {
        ...mockWinnerState,
        creatures: [nearLevelUpCreature]
      };

      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('winner')) {
          return Promise.resolve(JSON.stringify(nearLevelUpState));
        } else if (key.includes('loser')) {
          return Promise.resolve(JSON.stringify(mockLoserState));
        }
        return Promise.resolve(null);
      });

      const rewards = await battleRewardsManager.awardBattleRewards(
        'winner',
        'loser',
        ['creature-1'],
        ['creature-2'],
        180,
        'battle-123'
      );

      expect(rewards.levelUps).toContain('creature-1');
    });

    it('should throw error when player state not found', async () => {
      mockContext.redis.get.mockResolvedValue(null);

      await expect(
        battleRewardsManager.awardBattleRewards(
          'nonexistent',
          'loser',
          ['creature-1'],
          ['creature-2'],
          180,
          'battle-123'
        )
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });
  });

  describe('getPlayerBattleHistory', () => {
    it('should return empty history for new player', async () => {
      const history = await battleRewardsManager.getPlayerBattleHistory('new-player');
      
      expect(history.playerId).toBe('new-player');
      expect(history.totalBattles).toBe(0);
      expect(history.wins).toBe(0);
      expect(history.losses).toBe(0);
      expect(history.winStreak).toBe(0);
      expect(history.recentBattles).toEqual([]);
    });

    it('should return existing battle history', async () => {
      const mockHistory = {
        playerId: 'test-player',
        totalBattles: 5,
        wins: 3,
        losses: 2,
        winStreak: 2,
        longestWinStreak: 3,
        totalDamageDealt: 500,
        totalDamageReceived: 300,
        recentBattles: [
          {
            battleId: 'battle-1',
            opponentId: 'opponent-1',
            opponentUsername: 'Opponent1',
            result: 'win',
            creaturesUsed: ['creature-1'],
            rewards: { quantumEnergy: 50, experience: 100, materials: {}, creatureExperience: {}, levelUps: [] },
            battleDate: new Date().toISOString(),
            battleDuration: 180
          }
        ]
      };

      mockContext.redis.get.mockResolvedValue(JSON.stringify(mockHistory));

      const history = await battleRewardsManager.getPlayerBattleHistory('test-player');
      
      expect(history.totalBattles).toBe(5);
      expect(history.wins).toBe(3);
      expect(history.losses).toBe(2);
      expect(history.recentBattles).toHaveLength(1);
      expect(history.recentBattles[0].battleDate).toBeInstanceOf(Date);
    });
  });

  describe('getBattleRankings', () => {
    it('should return empty rankings when none exist', async () => {
      const rankings = await battleRewardsManager.getBattleRankings();
      expect(rankings).toEqual([]);
    });

    it('should return existing rankings', async () => {
      const mockRankings = [
        {
          playerId: 'player1',
          username: 'Player1',
          wins: 10,
          losses: 2,
          winRate: 0.83,
          totalBattles: 12,
          ranking: 1,
          lastBattleDate: new Date().toISOString()
        },
        {
          playerId: 'player2',
          username: 'Player2',
          wins: 8,
          losses: 4,
          winRate: 0.67,
          totalBattles: 12,
          ranking: 2,
          lastBattleDate: new Date().toISOString()
        }
      ];

      mockContext.redis.get.mockResolvedValue(JSON.stringify(mockRankings));

      const rankings = await battleRewardsManager.getBattleRankings();
      
      expect(rankings).toHaveLength(2);
      expect(rankings[0].ranking).toBe(1);
      expect(rankings[0].winRate).toBe(0.83);
      expect(rankings[0].lastBattleDate).toBeInstanceOf(Date);
    });

    it('should limit results to specified number', async () => {
      const mockRankings = Array.from({ length: 100 }, (_, i) => ({
        playerId: `player${i}`,
        username: `Player${i}`,
        wins: 10 - i,
        losses: i,
        winRate: (10 - i) / 10,
        totalBattles: 10,
        ranking: i + 1,
        lastBattleDate: new Date().toISOString()
      }));

      mockContext.redis.get.mockResolvedValue(JSON.stringify(mockRankings));

      const rankings = await battleRewardsManager.getBattleRankings(10);
      expect(rankings).toHaveLength(10);
    });
  });

  describe('getPlayerRanking', () => {
    it('should return player ranking when found', async () => {
      const mockRankings = [
        {
          playerId: 'target-player',
          username: 'TargetPlayer',
          wins: 5,
          losses: 3,
          winRate: 0.625,
          totalBattles: 8,
          ranking: 5,
          lastBattleDate: new Date().toISOString()
        }
      ];

      mockContext.redis.get.mockResolvedValue(JSON.stringify(mockRankings));

      const ranking = await battleRewardsManager.getPlayerRanking('target-player');
      
      expect(ranking).toBeDefined();
      expect(ranking?.playerId).toBe('target-player');
      expect(ranking?.ranking).toBe(5);
    });

    it('should return null when player not found in rankings', async () => {
      mockContext.redis.get.mockResolvedValue(JSON.stringify([]));

      const ranking = await battleRewardsManager.getPlayerRanking('nonexistent-player');
      expect(ranking).toBeNull();
    });
  });

  describe('experience calculations', () => {
    it('should calculate correct experience to next level', () => {
      const expToLevel2 = battleRewardsManager.calculateExperienceToNextLevel(1);
      const expToLevel3 = battleRewardsManager.calculateExperienceToNextLevel(2);
      const expToLevel10 = battleRewardsManager.calculateExperienceToNextLevel(9);

      expect(expToLevel2).toBe(400); // 2^2 * 100
      expect(expToLevel3).toBe(900); // 3^2 * 100
      expect(expToLevel10).toBe(10000); // 10^2 * 100
      
      // Higher levels should require more experience
      expect(expToLevel3).toBeGreaterThan(expToLevel2);
      expect(expToLevel10).toBeGreaterThan(expToLevel3);
    });

    it('should calculate correct creature experience to next level', () => {
      const creatureExpToLevel2 = battleRewardsManager.calculateCreatureExperienceToNextLevel(1);
      const creatureExpToLevel3 = battleRewardsManager.calculateCreatureExperienceToNextLevel(2);
      
      expect(creatureExpToLevel2).toBeGreaterThan(0);
      expect(creatureExpToLevel3).toBeGreaterThan(creatureExpToLevel2);
      
      // Creature leveling should be faster than player leveling
      const playerExpToLevel2 = battleRewardsManager.calculateExperienceToNextLevel(1);
      expect(creatureExpToLevel2).toBeLessThan(playerExpToLevel2);
    });
  });

  describe('error handling', () => {
    it('should handle Redis errors gracefully in getPlayerBattleHistory', async () => {
      mockContext.redis.get.mockRejectedValue(new Error('Redis error'));

      const history = await battleRewardsManager.getPlayerBattleHistory('test-player');
      
      // Should return empty history instead of throwing
      expect(history.totalBattles).toBe(0);
      expect(history.playerId).toBe('test-player');
    });

    it('should handle Redis errors gracefully in getBattleRankings', async () => {
      mockContext.redis.get.mockRejectedValue(new Error('Redis error'));

      const rankings = await battleRewardsManager.getBattleRankings();
      
      // Should return empty array instead of throwing
      expect(rankings).toEqual([]);
    });

    it('should handle Redis errors gracefully in getPlayerRanking', async () => {
      mockContext.redis.get.mockRejectedValue(new Error('Redis error'));

      const ranking = await battleRewardsManager.getPlayerRanking('test-player');
      
      // Should return null instead of throwing
      expect(ranking).toBeNull();
    });
  });
});