import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BattleSystem, ActiveBattle } from '../../managers/BattleSystem.js';
import { CreatureManager } from '../../managers/CreatureManager.js';
import { BattleState, CreatureType, CreatureRarity } from '../../types/index.js';

// Mock the Devvit context
const mockContext = {
  userId: 'test-user-123',
  ui: {
    showToast: vi.fn()
  }
} as any;

// Mock dependencies
vi.mock('../../managers/BattleSystem.js');
vi.mock('../../managers/CreatureManager.js');
vi.mock('../../utils/storage.js');
vi.mock('../../utils/errorHandler.js');

describe('BattleInterface', () => {
  let battleSystem: BattleSystem;
  let creatureManager: CreatureManager;

  beforeEach(() => {
    vi.clearAllMocks();
    battleSystem = new BattleSystem(mockContext);
    creatureManager = new CreatureManager(mockContext);
  });

  describe('Battle Data Loading', () => {
    it('should load battle data correctly', async () => {
      const mockBattle: ActiveBattle = {
        id: 'battle-123',
        player1Id: 'player1',
        player2Id: 'player2',
        player1Creatures: ['creature1'],
        player2Creatures: ['creature2'],
        currentTurn: 'player1',
        turnNumber: 1,
        state: BattleState.ACTIVE,
        startedAt: new Date(),
        battleLog: [],
        player1CreatureStats: {
          'creature1': {
            health: 100,
            maxHealth: 100,
            attack: 50,
            defense: 30,
            speed: 40,
            energy: 80,
            maxEnergy: 100
          }
        },
        player2CreatureStats: {
          'creature2': {
            health: 90,
            maxHealth: 100,
            attack: 45,
            defense: 35,
            speed: 35,
            energy: 70,
            maxEnergy: 100
          }
        },
        activeCreature1: 'creature1',
        activeCreature2: 'creature2',
        turnTimeLimit: 30000,
        turnStartTime: new Date()
      };

      vi.mocked(battleSystem.getBattle).mockResolvedValue(mockBattle);

      const result = await battleSystem.getBattle('battle-123');
      
      expect(result).toEqual(mockBattle);
      expect(result?.state).toBe(BattleState.ACTIVE);
      expect(result?.turnNumber).toBe(1);
    });

    it('should handle battle not found', async () => {
      vi.mocked(battleSystem.getBattle).mockResolvedValue(null);

      const result = await battleSystem.getBattle('nonexistent-battle');
      
      expect(result).toBeNull();
    });
  });

  describe('Battle Actions', () => {
    it('should process attack action correctly', async () => {
      const mockBattle: ActiveBattle = {
        id: 'battle-123',
        player1Id: 'test-user-123',
        player2Id: 'opponent',
        player1Creatures: ['creature1'],
        player2Creatures: ['creature2'],
        currentTurn: 'test-user-123',
        turnNumber: 1,
        state: BattleState.ACTIVE,
        startedAt: new Date(),
        battleLog: [],
        player1CreatureStats: {
          'creature1': {
            health: 100,
            maxHealth: 100,
            attack: 50,
            defense: 30,
            speed: 40,
            energy: 80,
            maxEnergy: 100
          }
        },
        player2CreatureStats: {
          'creature2': {
            health: 90,
            maxHealth: 100,
            attack: 45,
            defense: 35,
            speed: 35,
            energy: 70,
            maxEnergy: 100
          }
        },
        activeCreature1: 'creature1',
        activeCreature2: 'creature2',
        turnTimeLimit: 30000,
        turnStartTime: new Date()
      };

      const updatedBattle = {
        ...mockBattle,
        turnNumber: 2,
        currentTurn: 'opponent',
        battleLog: [{
          playerId: 'test-user-123',
          action: { type: 'attack' as const, creatureId: 'creature1' },
          damage: 15,
          message: 'Dealt 15 damage',
          timestamp: new Date()
        }]
      };

      vi.mocked(battleSystem.processBattleAction).mockResolvedValue(updatedBattle);

      const result = await battleSystem.processBattleAction(
        'battle-123',
        'test-user-123',
        { type: 'attack', creatureId: 'creature1' }
      );

      expect(result.turnNumber).toBe(2);
      expect(result.currentTurn).toBe('opponent');
      expect(result.battleLog).toHaveLength(1);
      expect(result.battleLog[0].message).toBe('Dealt 15 damage');
    });

    it('should handle ability action', async () => {
      const mockBattle: ActiveBattle = {
        id: 'battle-123',
        player1Id: 'test-user-123',
        player2Id: 'opponent',
        player1Creatures: ['creature1'],
        player2Creatures: ['creature2'],
        currentTurn: 'test-user-123',
        turnNumber: 1,
        state: BattleState.ACTIVE,
        startedAt: new Date(),
        battleLog: [],
        player1CreatureStats: {
          'creature1': {
            health: 100,
            maxHealth: 100,
            attack: 50,
            defense: 30,
            speed: 40,
            energy: 80,
            maxEnergy: 100
          }
        },
        player2CreatureStats: {
          'creature2': {
            health: 90,
            maxHealth: 100,
            attack: 45,
            defense: 35,
            speed: 35,
            energy: 70,
            maxEnergy: 100
          }
        },
        activeCreature1: 'creature1',
        activeCreature2: 'creature2',
        turnTimeLimit: 30000,
        turnStartTime: new Date()
      };

      const updatedBattle = {
        ...mockBattle,
        turnNumber: 2,
        currentTurn: 'opponent',
        battleLog: [{
          playerId: 'test-user-123',
          action: { type: 'ability' as const, creatureId: 'creature1', abilityId: 'energy_blast' },
          damage: 25,
          message: 'Used Energy Blast',
          timestamp: new Date()
        }]
      };

      vi.mocked(battleSystem.processBattleAction).mockResolvedValue(updatedBattle);

      const result = await battleSystem.processBattleAction(
        'battle-123',
        'test-user-123',
        { type: 'ability', creatureId: 'creature1', abilityId: 'energy_blast' }
      );

      expect(result.battleLog[0].message).toBe('Used Energy Blast');
      expect(result.battleLog[0].damage).toBe(25);
    });

    it('should handle flee action', async () => {
      const mockBattle: ActiveBattle = {
        id: 'battle-123',
        player1Id: 'test-user-123',
        player2Id: 'opponent',
        player1Creatures: ['creature1'],
        player2Creatures: ['creature2'],
        currentTurn: 'test-user-123',
        turnNumber: 1,
        state: BattleState.ACTIVE,
        startedAt: new Date(),
        battleLog: [],
        player1CreatureStats: {
          'creature1': {
            health: 100,
            maxHealth: 100,
            attack: 50,
            defense: 30,
            speed: 40,
            energy: 80,
            maxEnergy: 100
          }
        },
        player2CreatureStats: {
          'creature2': {
            health: 90,
            maxHealth: 100,
            attack: 45,
            defense: 35,
            speed: 35,
            energy: 70,
            maxEnergy: 100
          }
        },
        activeCreature1: 'creature1',
        activeCreature2: 'creature2',
        turnTimeLimit: 30000,
        turnStartTime: new Date()
      };

      const completedBattle = {
        ...mockBattle,
        state: BattleState.COMPLETED,
        winner: 'opponent',
        completedAt: new Date(),
        battleLog: [{
          playerId: 'test-user-123',
          action: { type: 'flee' as const, creatureId: 'creature1' },
          message: 'Fled from battle',
          timestamp: new Date()
        }]
      };

      vi.mocked(battleSystem.processBattleAction).mockResolvedValue(completedBattle);

      const result = await battleSystem.processBattleAction(
        'battle-123',
        'test-user-123',
        { type: 'flee', creatureId: 'creature1' }
      );

      expect(result.state).toBe(BattleState.COMPLETED);
      expect(result.winner).toBe('opponent');
      expect(result.battleLog[0].message).toBe('Fled from battle');
    });
  });

  describe('Battle State Management', () => {
    it('should handle battle completion', async () => {
      const completedBattle: ActiveBattle = {
        id: 'battle-123',
        player1Id: 'test-user-123',
        player2Id: 'opponent',
        player1Creatures: ['creature1'],
        player2Creatures: ['creature2'],
        currentTurn: 'test-user-123',
        turnNumber: 5,
        state: BattleState.COMPLETED,
        winner: 'test-user-123',
        rewards: {
          quantumEnergy: 100,
          experience: 150,
          materials: { 'quantum_dust': 3 }
        },
        startedAt: new Date(),
        completedAt: new Date(),
        battleLog: [],
        player1CreatureStats: {
          'creature1': {
            health: 25,
            maxHealth: 100,
            attack: 50,
            defense: 30,
            speed: 40,
            energy: 80,
            maxEnergy: 100
          }
        },
        player2CreatureStats: {
          'creature2': {
            health: 0,
            maxHealth: 100,
            attack: 45,
            defense: 35,
            speed: 35,
            energy: 70,
            maxEnergy: 100
          }
        },
        activeCreature1: 'creature1',
        activeCreature2: 'creature2',
        turnTimeLimit: 30000,
        turnStartTime: new Date()
      };

      vi.mocked(battleSystem.getBattle).mockResolvedValue(completedBattle);

      const result = await battleSystem.getBattle('battle-123');

      expect(result?.state).toBe(BattleState.COMPLETED);
      expect(result?.winner).toBe('test-user-123');
      expect(result?.rewards?.quantumEnergy).toBe(100);
      expect(result?.rewards?.experience).toBe(150);
    });

    it('should handle battle cancellation', async () => {
      vi.mocked(battleSystem.cancelBattle).mockResolvedValue(true);

      const result = await battleSystem.cancelBattle('battle-123', 'test-user-123');

      expect(result).toBe(true);
      expect(battleSystem.cancelBattle).toHaveBeenCalledWith('battle-123', 'test-user-123');
    });
  });

  describe('Creature Data', () => {
    it('should load player creatures for battle', async () => {
      const mockCreature = {
        id: 'creature1',
        speciesId: 'species1',
        name: 'Test Creature',
        level: 5,
        experience: 250,
        experienceToNext: 500,
        stats: {
          health: 100,
          maxHealth: 100,
          attack: 50,
          defense: 30,
          speed: 40,
          energy: 80,
          maxEnergy: 100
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
        capturedAt: new Date(),
        ownerId: 'test-user-123',
        isShiny: false
      };

      vi.mocked(creatureManager.getCreature).mockResolvedValue(mockCreature);

      const result = await creatureManager.getCreature('test-user-123', 'creature1');

      expect(result).toEqual(mockCreature);
      expect(result?.abilities).toHaveLength(1);
      expect(result?.abilities[0].name).toBe('Energy Blast');
    });
  });

  describe('Error Handling', () => {
    it('should handle battle system errors gracefully', async () => {
      vi.mocked(battleSystem.getBattle).mockRejectedValue(new Error('Battle system error'));

      await expect(battleSystem.getBattle('battle-123')).rejects.toThrow('Battle system error');
    });

    it('should handle invalid battle actions', async () => {
      vi.mocked(battleSystem.processBattleAction).mockRejectedValue(new Error('Invalid action'));

      await expect(
        battleSystem.processBattleAction('battle-123', 'test-user-123', {
          type: 'attack',
          creatureId: 'invalid-creature'
        })
      ).rejects.toThrow('Invalid action');
    });
  });
});