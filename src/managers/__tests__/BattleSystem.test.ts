import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BattleSystem, BattleAction } from '../BattleSystem.js';
import { BattleState, CreatureType, CreatureRarity, GameState } from '../../types/index.js';

// Mock the Context and dependencies
const mockContext = {
  userId: 'test-user-123',
  redis: {
    set: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(null),
    del: vi.fn().mockResolvedValue(1),
    expire: vi.fn().mockResolvedValue(1)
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
  abilities: [
    {
      id: 'energy_blast',
      name: 'Energy Blast',
      description: 'A powerful energy attack',
      energyCost: 20,
      damage: 25,
      cooldown: 0
    }
  ],
  evolutionStage: 1,
  type: CreatureType.ENERGY,
  rarity: CreatureRarity.COMMON,
  capturedAt: new Date('2024-01-01'),
  ownerId: 'player1',
  isShiny: false
};

const mockCreature2 = {
  id: 'creature-2',
  speciesId: 'crystal-mite',
  name: 'Crystal Mite',
  level: 4,
  experience: 120,
  experienceToNext: 180,
  stats: {
    health: 200,
    maxHealth: 200,
    attack: 35,
    defense: 45,
    speed: 40,
    energy: 60,
    maxEnergy: 60
  },
  abilities: [
    {
      id: 'heal',
      name: 'Heal',
      description: 'Restore health',
      energyCost: 15,
      healAmount: 20,
      cooldown: 0
    }
  ],
  evolutionStage: 1,
  type: CreatureType.MATTER,
  rarity: CreatureRarity.COMMON,
  capturedAt: new Date('2024-01-02'),
  ownerId: 'player2',
  isShiny: false
};

const mockPlayer1State = {
  player: {
    id: 'player1',
    username: 'Player1',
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

const mockPlayer2State = {
  player: {
    id: 'player2',
    username: 'Player2',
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

describe('BattleSystem', () => {
  let battleSystem: BattleSystem;

  beforeEach(() => {
    vi.clearAllMocks();
    battleSystem = new BattleSystem(mockContext);
    
    // Setup default mock responses
    mockContext.redis.get.mockImplementation((key: string) => {
      if (key.includes('player1')) {
        return Promise.resolve(JSON.stringify(mockPlayer1State));
      } else if (key.includes('player2')) {
        return Promise.resolve(JSON.stringify(mockPlayer2State));
      }
      return Promise.resolve(null);
    });
  });

  describe('initializeBattle', () => {
    it('should successfully initialize a battle between two players', async () => {
      const battle = await battleSystem.initializeBattle(
        'player1',
        'player2',
        ['creature-1'],
        ['creature-2']
      );

      expect(battle).toBeDefined();
      expect(battle.player1Id).toBe('player1');
      expect(battle.player2Id).toBe('player2');
      expect(battle.state).toBe(BattleState.ACTIVE);
      expect(battle.player1Creatures).toEqual(['creature-1']);
      expect(battle.player2Creatures).toEqual(['creature-2']);
      expect(battle.turnNumber).toBe(1);
      expect(battle.battleLog).toEqual([]);
      expect(mockContext.redis.set).toHaveBeenCalled();
    });

    it('should determine turn order based on creature speed', async () => {
      // Mock creature with higher speed for player2
      const fastCreature = {
        ...mockCreature2,
        stats: { ...mockCreature2.stats, speed: 80 }
      };
      const fastPlayer2State = {
        ...mockPlayer2State,
        creatures: [fastCreature]
      };

      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('player1')) {
          return Promise.resolve(JSON.stringify(mockPlayer1State));
        } else if (key.includes('player2')) {
          return Promise.resolve(JSON.stringify(fastPlayer2State));
        }
        return Promise.resolve(null);
      });

      const battle = await battleSystem.initializeBattle(
        'player1',
        'player2',
        ['creature-1'],
        ['creature-2']
      );

      expect(battle.currentTurn).toBe('player2'); // Player2 should go first due to higher speed
    });

    it('should throw error when player not found', async () => {
      mockContext.redis.get.mockResolvedValue(null);

      await expect(
        battleSystem.initializeBattle('player1', 'nonexistent', ['creature-1'], ['creature-2'])
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });

    it('should throw error when no creatures selected', async () => {
      await expect(
        battleSystem.initializeBattle('player1', 'player2', [], ['creature-2'])
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });

    it('should throw error when too many creatures selected', async () => {
      await expect(
        battleSystem.initializeBattle(
          'player1', 
          'player2', 
          ['creature-1', 'creature-2', 'creature-3', 'creature-4'], 
          ['creature-2']
        )
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });

    it('should throw error when creature has no health', async () => {
      const faintedCreature = {
        ...mockCreature1,
        stats: { ...mockCreature1.stats, health: 0 }
      };
      const faintedPlayerState = {
        ...mockPlayer1State,
        creatures: [faintedCreature]
      };

      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('player1')) {
          return Promise.resolve(JSON.stringify(faintedPlayerState));
        } else if (key.includes('player2')) {
          return Promise.resolve(JSON.stringify(mockPlayer2State));
        }
        return Promise.resolve(null);
      });

      await expect(
        battleSystem.initializeBattle('player1', 'player2', ['creature-1'], ['creature-2'])
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });
  });

  describe('processBattleAction', () => {
    let mockBattle: any;

    beforeEach(async () => {
      mockBattle = await battleSystem.initializeBattle(
        'player1',
        'player2',
        ['creature-1'],
        ['creature-2']
      );
    });

    it('should process attack action successfully', async () => {
      const action: BattleAction = {
        type: 'attack',
        creatureId: 'creature-1'
      };

      const originalTurn = mockBattle.currentTurn;
      const updatedBattle = await battleSystem.processBattleAction(
        mockBattle.id,
        originalTurn,
        action
      );

      expect(updatedBattle.battleLog).toHaveLength(1);
      expect(updatedBattle.battleLog[0].action.type).toBe('attack');
      expect(updatedBattle.battleLog[0].damage).toBeGreaterThan(0);
      
      // Battle should process the action successfully
      expect(updatedBattle.battleLog[0].playerId).toBe(originalTurn);
      expect(updatedBattle.battleLog[0].message).toContain('damage');
    });

    it('should process ability action successfully', async () => {
      const action: BattleAction = {
        type: 'ability',
        creatureId: 'creature-1',
        abilityId: 'energy_blast'
      };

      const updatedBattle = await battleSystem.processBattleAction(
        mockBattle.id,
        mockBattle.currentTurn,
        action
      );

      expect(updatedBattle.battleLog).toHaveLength(1);
      expect(updatedBattle.battleLog[0].action.type).toBe('ability');
      expect(updatedBattle.battleLog[0].message).toContain('Energy Blast');
    });

    it('should process defend action successfully', async () => {
      const action: BattleAction = {
        type: 'defend',
        creatureId: 'creature-1'
      };

      const updatedBattle = await battleSystem.processBattleAction(
        mockBattle.id,
        mockBattle.currentTurn,
        action
      );

      expect(updatedBattle.battleLog).toHaveLength(1);
      expect(updatedBattle.battleLog[0].action.type).toBe('defend');
      expect(updatedBattle.battleLog[0].message).toContain('Defending');
    });

    it('should end battle when flee action is used', async () => {
      const action: BattleAction = {
        type: 'flee',
        creatureId: 'creature-1'
      };

      const updatedBattle = await battleSystem.processBattleAction(
        mockBattle.id,
        mockBattle.currentTurn,
        action
      );

      expect(updatedBattle.state).toBe(BattleState.COMPLETED);
      expect(updatedBattle.winner).toBe(
        mockBattle.currentTurn === 'player1' ? 'player2' : 'player1'
      );
    });

    it('should throw error when not player turn', async () => {
      const wrongPlayer = mockBattle.currentTurn === 'player1' ? 'player2' : 'player1';
      const action: BattleAction = {
        type: 'attack',
        creatureId: 'creature-1'
      };

      await expect(
        battleSystem.processBattleAction(mockBattle.id, wrongPlayer, action)
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });

    it('should throw error for non-existent battle', async () => {
      const action: BattleAction = {
        type: 'attack',
        creatureId: 'creature-1'
      };

      await expect(
        battleSystem.processBattleAction('nonexistent-battle', 'player1', action)
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });
  });

  describe('getBattle', () => {
    it('should retrieve battle from memory when available', async () => {
      const originalBattle = await battleSystem.initializeBattle(
        'player1',
        'player2',
        ['creature-1'],
        ['creature-2']
      );

      const retrievedBattle = await battleSystem.getBattle(originalBattle.id);
      expect(retrievedBattle).toBeDefined();
      expect(retrievedBattle?.id).toBe(originalBattle.id);
    });

    it('should return null for non-existent battle', async () => {
      const battle = await battleSystem.getBattle('nonexistent-battle');
      expect(battle).toBeNull();
    });
  });

  describe('cancelBattle', () => {
    let mockBattle: any;

    beforeEach(async () => {
      mockBattle = await battleSystem.initializeBattle(
        'player1',
        'player2',
        ['creature-1'],
        ['creature-2']
      );
    });

    it('should successfully cancel battle', async () => {
      const result = await battleSystem.cancelBattle(mockBattle.id, 'player1');
      expect(result).toBe(true);

      const cancelledBattle = await battleSystem.getBattle(mockBattle.id);
      expect(cancelledBattle).toBeNull(); // Should be removed from active battles
    });

    it('should set correct winner when battle is cancelled', async () => {
      await battleSystem.cancelBattle(mockBattle.id, 'player1');
      
      // The battle should be saved with player2 as winner since player1 forfeited
      expect(mockContext.redis.set).toHaveBeenCalledWith(
        expect.stringContaining('battle:'),
        expect.stringContaining('"winner":"player2"')
      );
    });

    it('should throw error when player not in battle', async () => {
      await expect(
        battleSystem.cancelBattle(mockBattle.id, 'player3')
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });

    it('should throw error for non-existent battle', async () => {
      await expect(
        battleSystem.cancelBattle('nonexistent-battle', 'player1')
      ).rejects.toThrow('Something went wrong. Please refresh and try again.');
    });
  });

  describe('damage calculation', () => {
    it('should calculate damage based on attack and defense stats', async () => {
      const mockBattle = await battleSystem.initializeBattle(
        'player1',
        'player2',
        ['creature-1'],
        ['creature-2']
      );

      const action: BattleAction = {
        type: 'attack',
        creatureId: 'creature-1'
      };

      const updatedBattle = await battleSystem.processBattleAction(
        mockBattle.id,
        mockBattle.currentTurn,
        action
      );

      const damage = updatedBattle.battleLog[0].damage;
      expect(damage).toBeGreaterThan(0);
      
      // Damage should be at least 1 due to minimum damage rule
      expect(damage).toBeGreaterThanOrEqual(1);
      
      // For these test creatures (attack 40, defense 45), damage should be minimal but at least 1
      expect(damage).toBeLessThanOrEqual(10); // Should be low damage due to high defense
    });

    it('should ensure minimum damage of 1', async () => {
      // Create a scenario where defense is higher than attack
      const weakCreature = {
        ...mockCreature1,
        stats: { ...mockCreature1.stats, attack: 10 }
      };
      const strongCreature = {
        ...mockCreature2,
        stats: { ...mockCreature2.stats, defense: 50 }
      };

      const weakPlayerState = {
        ...mockPlayer1State,
        creatures: [weakCreature]
      };
      const strongPlayerState = {
        ...mockPlayer2State,
        creatures: [strongCreature]
      };

      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('player1')) {
          return Promise.resolve(JSON.stringify(weakPlayerState));
        } else if (key.includes('player2')) {
          return Promise.resolve(JSON.stringify(strongPlayerState));
        }
        return Promise.resolve(null);
      });

      const mockBattle = await battleSystem.initializeBattle(
        'player1',
        'player2',
        ['creature-1'],
        ['creature-2']
      );

      const action: BattleAction = {
        type: 'attack',
        creatureId: 'creature-1'
      };

      const updatedBattle = await battleSystem.processBattleAction(
        mockBattle.id,
        mockBattle.currentTurn,
        action
      );

      const damage = updatedBattle.battleLog[0].damage;
      expect(damage).toBeGreaterThanOrEqual(1);
    });
  });

  describe('battle end conditions', () => {
    it('should end battle when all creatures of one player are defeated', async () => {
      // Create a battle with low health creatures
      const lowHealthCreature1 = {
        ...mockCreature1,
        stats: { ...mockCreature1.stats, health: 1, maxHealth: 100 }
      };
      const lowHealthCreature2 = {
        ...mockCreature2,
        stats: { ...mockCreature2.stats, health: 100, maxHealth: 100 }
      };

      const lowHealthPlayer1State = {
        ...mockPlayer1State,
        creatures: [lowHealthCreature1]
      };
      const healthyPlayer2State = {
        ...mockPlayer2State,
        creatures: [lowHealthCreature2]
      };

      mockContext.redis.get.mockImplementation((key: string) => {
        if (key.includes('player1')) {
          return Promise.resolve(JSON.stringify(lowHealthPlayer1State));
        } else if (key.includes('player2')) {
          return Promise.resolve(JSON.stringify(healthyPlayer2State));
        }
        return Promise.resolve(null);
      });

      const mockBattle = await battleSystem.initializeBattle(
        'player1',
        'player2',
        ['creature-1'],
        ['creature-2']
      );

      // Ensure player1 goes first (the one with low health creature)
      if (mockBattle.currentTurn !== 'player1') {
        // Switch turns to make player1 go first
        mockBattle.currentTurn = 'player1';
      }

      // Player2 attacks and should defeat player1's creature
      const action: BattleAction = {
        type: 'attack',
        creatureId: 'creature-2'
      };

      // Switch to player2's turn
      mockBattle.currentTurn = 'player2';

      const updatedBattle = await battleSystem.processBattleAction(
        mockBattle.id,
        'player2',
        action
      );

      // Battle should end with player2 as winner
      expect(updatedBattle.state).toBe(BattleState.COMPLETED);
      expect(updatedBattle.winner).toBe('player2');
      expect(updatedBattle.completedAt).toBeDefined();
    });
  });

  describe('findOpponents', () => {
    it('should return empty array for now (placeholder implementation)', async () => {
      const opponents = await battleSystem.findOpponents('player1');
      expect(opponents).toEqual([]);
    });
  });
});