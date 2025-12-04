import { Context } from '@devvit/public-api';
import { 
  Battle, 
  BattleState, 
  Creature, 
  CreatureStats, 
  CreatureAbility, 
  GameSession,
  Player 
} from '../types/index.js';
import { StorageManager } from '../utils/storage.js';
import { CreatureManager } from './CreatureManager.js';
import { PlayerManager } from './PlayerManager.js';
import { BattleRewardsManager } from './BattleRewardsManager.js';
import { ErrorHandler } from '../utils/errorHandler.js';

export interface BattleAction {
  type: 'attack' | 'ability' | 'defend' | 'flee';
  creatureId: string;
  targetId?: string;
  abilityId?: string;
}

export interface BattleResult {
  winner: string;
  loser: string;
  rewards: {
    quantumEnergy: number;
    experience: number;
    materials: Record<string, number>;
  };
  battleLog: string[];
}

export interface BattleTurn {
  playerId: string;
  action: BattleAction;
  damage?: number;
  healing?: number;
  statusEffect?: string;
  message: string;
  timestamp: Date;
}

export interface ActiveBattle extends Battle {
  battleLog: BattleTurn[];
  player1CreatureStats: Record<string, CreatureStats>;
  player2CreatureStats: Record<string, CreatureStats>;
  activeCreature1: string;
  activeCreature2: string;
  turnTimeLimit: number;
  turnStartTime: Date;
}

export class BattleSystem {
  private context: Context;
  private storageManager: StorageManager;
  private creatureManager: CreatureManager;
  private playerManager: PlayerManager;
  private battleRewardsManager: BattleRewardsManager;
  private activeBattles: Map<string, ActiveBattle> = new Map();

  constructor(context: Context) {
    this.context = context;
    this.storageManager = new StorageManager(context);
    this.creatureManager = new CreatureManager(context);
    this.playerManager = new PlayerManager(context);
    this.battleRewardsManager = new BattleRewardsManager(context);
  }

  /**
   * Initialize a battle between two players
   */
  async initializeBattle(
    player1Id: string, 
    player2Id: string, 
    player1CreatureIds: string[], 
    player2CreatureIds: string[]
  ): Promise<ActiveBattle> {
    try {
      // Validate players exist
      const player1State = await this.storageManager.loadGameState(player1Id);
      const player2State = await this.storageManager.loadGameState(player2Id);
      
      if (!player1State || !player2State) {
        const error = new Error('One or both players not found');
        const gameError = ErrorHandler.handleError(error, player1Id);
        throw new Error(ErrorHandler.getUserMessage(gameError));
      }

      // Validate creatures belong to players and are available
      const player1Creatures = await this.validateBattleCreatures(player1Id, player1CreatureIds);
      const player2Creatures = await this.validateBattleCreatures(player2Id, player2CreatureIds);

      // Generate battle ID
      const battleId = `battle_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Determine turn order based on creature speed
      const player1Speed = this.calculateAverageSpeed(player1Creatures);
      const player2Speed = this.calculateAverageSpeed(player2Creatures);
      const firstPlayer = player1Speed >= player2Speed ? player1Id : player2Id;

      // Create battle instance
      const battle: ActiveBattle = {
        id: battleId,
        player1Id,
        player2Id,
        player1Creatures: player1CreatureIds,
        player2Creatures: player2CreatureIds,
        currentTurn: firstPlayer,
        turnNumber: 1,
        state: BattleState.ACTIVE,
        startedAt: new Date(),
        battleLog: [],
        player1CreatureStats: this.initializeCreatureStats(player1Creatures),
        player2CreatureStats: this.initializeCreatureStats(player2Creatures),
        activeCreature1: player1CreatureIds[0],
        activeCreature2: player2CreatureIds[0],
        turnTimeLimit: 30000, // 30 seconds per turn
        turnStartTime: new Date()
      };

      // Store battle in memory and persistent storage
      this.activeBattles.set(battleId, battle);
      await this.storageManager.saveBattle(battleId, battle);

      // Update player states to indicate they're in battle
      await this.updatePlayerBattleState(player1Id, battleId);
      await this.updatePlayerBattleState(player2Id, battleId);

      console.log(`Battle ${battleId} initialized between ${player1Id} and ${player2Id}`);
      return battle;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, player1Id);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Process a battle action from a player
   */
  async processBattleAction(battleId: string, playerId: string, action: BattleAction): Promise<ActiveBattle> {
    try {
      const battle = await this.getBattle(battleId);
      if (!battle) {
        const error = new Error('Battle not found');
        const gameError = ErrorHandler.handleError(error, playerId);
        throw new Error(ErrorHandler.getUserMessage(gameError));
      }

      // Validate it's the player's turn
      if (battle.currentTurn !== playerId) {
        throw new Error('Not your turn');
      }

      // Validate battle is active
      if (battle.state !== BattleState.ACTIVE) {
        throw new Error('Battle is not active');
      }

      // Process the action
      const turnResult = await this.executeAction(battle, playerId, action);
      battle.battleLog.push(turnResult);

      // Handle flee action immediately
      if (action.type === 'flee') {
        battle.state = BattleState.COMPLETED;
        battle.winner = battle.currentTurn === battle.player1Id ? battle.player2Id : battle.player1Id;
        battle.completedAt = new Date();

        // Award rewards and update player states
        const battleResult: BattleResult = {
          winner: battle.winner,
          loser: battle.currentTurn,
          rewards: {
            quantumEnergy: 25, // Reduced rewards for forfeit
            experience: 50,
            materials: {}
          },
          battleLog: battle.battleLog.map(turn => turn.message)
        };
        
        await this.awardBattleRewards(battleResult, battle);
        await this.clearPlayerBattleState(battle.player1Id);
        await this.clearPlayerBattleState(battle.player2Id);
      } else {
        // Check for battle end conditions
        const battleResult = this.checkBattleEnd(battle);
        if (battleResult) {
          battle.state = BattleState.COMPLETED;
          battle.winner = battleResult.winner;
          battle.rewards = battleResult.rewards;
          battle.completedAt = new Date();

          // Award rewards and update player states
          await this.awardBattleRewards(battleResult, battle);
          await this.clearPlayerBattleState(battle.player1Id);
          await this.clearPlayerBattleState(battle.player2Id);
        } else {
          // Switch turns
          battle.currentTurn = battle.currentTurn === battle.player1Id ? battle.player2Id : battle.player1Id;
          battle.turnNumber++;
          battle.turnStartTime = new Date();
        }
      }

      // Update battle storage
      this.activeBattles.set(battleId, battle);
      await this.storageManager.saveBattle(battleId, battle);

      return battle;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, playerId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Get battle by ID
   */
  async getBattle(battleId: string): Promise<ActiveBattle | null> {
    try {
      // Check memory first
      if (this.activeBattles.has(battleId)) {
        return this.activeBattles.get(battleId)!;
      }

      // Load from storage
      const battle = await this.storageManager.loadBattle(battleId);
      if (battle && battle.state === BattleState.ACTIVE) {
        this.activeBattles.set(battleId, battle as ActiveBattle);
        return battle as ActiveBattle;
      }

      return null;
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error));
      return null;
    }
  }

  /**
   * Find available opponents for matchmaking
   */
  async findOpponents(playerId: string, maxResults: number = 5): Promise<Player[]> {
    try {
      const playerState = await this.storageManager.loadGameState(playerId);
      if (!playerState) {
        throw new Error('Player not found');
      }

      // For now, return a placeholder implementation
      // In a real implementation, this would query for other players
      // within a similar level range who are available for battle
      return [];
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error, playerId));
      return [];
    }
  }

  /**
   * Cancel a battle (forfeit)
   */
  async cancelBattle(battleId: string, playerId: string): Promise<boolean> {
    try {
      const battle = await this.getBattle(battleId);
      if (!battle) {
        const error = new Error('Battle not found');
        const gameError = ErrorHandler.handleError(error, playerId);
        throw new Error(ErrorHandler.getUserMessage(gameError));
      }

      // Verify player is in this battle
      if (battle.player1Id !== playerId && battle.player2Id !== playerId) {
        throw new Error('You are not in this battle');
      }

      // Mark battle as cancelled
      battle.state = BattleState.CANCELLED;
      battle.completedAt = new Date();
      battle.winner = battle.player1Id === playerId ? battle.player2Id : battle.player1Id;

      // Clear player battle states
      await this.clearPlayerBattleState(battle.player1Id);
      await this.clearPlayerBattleState(battle.player2Id);

      // Update storage
      this.activeBattles.delete(battleId);
      await this.storageManager.saveBattle(battleId, battle);

      console.log(`Battle ${battleId} cancelled by player ${playerId}`);
      return true;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, playerId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Get player's battle history
   */
  async getPlayerBattleHistory(playerId: string) {
    return await this.battleRewardsManager.getPlayerBattleHistory(playerId);
  }

  /**
   * Get global battle rankings
   */
  async getBattleRankings(limit?: number) {
    return await this.battleRewardsManager.getBattleRankings(limit);
  }

  /**
   * Get player's current ranking
   */
  async getPlayerRanking(playerId: string) {
    return await this.battleRewardsManager.getPlayerRanking(playerId);
  }

  /**
   * Private helper methods
   */
  private async validateBattleCreatures(playerId: string, creatureIds: string[]): Promise<Creature[]> {
    if (creatureIds.length === 0 || creatureIds.length > 3) {
      throw new Error('Must select 1-3 creatures for battle');
    }

    const creatures: Creature[] = [];
    for (const creatureId of creatureIds) {
      const creature = await this.creatureManager.getCreature(playerId, creatureId);
      if (!creature) {
        throw new Error(`Creature ${creatureId} not found`);
      }
      
      // Check creature health
      if (creature.stats.health <= 0) {
        throw new Error(`Creature ${creature.name} is fainted and cannot battle`);
      }

      creatures.push(creature);
    }

    return creatures;
  }

  private calculateAverageSpeed(creatures: Creature[]): number {
    const totalSpeed = creatures.reduce((sum, creature) => {
      const effectiveStats = this.creatureManager.calculateEffectiveStats(creature);
      return sum + effectiveStats.speed;
    }, 0);
    return totalSpeed / creatures.length;
  }

  private initializeCreatureStats(creatures: Creature[]): Record<string, CreatureStats> {
    const stats: Record<string, CreatureStats> = {};
    creatures.forEach(creature => {
      stats[creature.id] = this.creatureManager.calculateEffectiveStats(creature);
    });
    return stats;
  }

  private async executeAction(battle: ActiveBattle, playerId: string, action: BattleAction): Promise<BattleTurn> {
    const isPlayer1 = battle.player1Id === playerId;
    const activeCreatureId = isPlayer1 ? battle.activeCreature1 : battle.activeCreature2;
    const targetCreatureId = isPlayer1 ? battle.activeCreature2 : battle.activeCreature1;
    
    const attackerStats = isPlayer1 ? 
      battle.player1CreatureStats[activeCreatureId] : 
      battle.player2CreatureStats[activeCreatureId];
    
    const defenderStats = isPlayer1 ? 
      battle.player2CreatureStats[targetCreatureId] : 
      battle.player1CreatureStats[targetCreatureId];

    let damage = 0;
    let healing = 0;
    let message = '';

    switch (action.type) {
      case 'attack':
        damage = this.calculateDamage(attackerStats, defenderStats);
        defenderStats.health = Math.max(0, defenderStats.health - damage);
        message = `Dealt ${damage} damage`;
        break;

      case 'ability':
        if (action.abilityId) {
          const abilityResult = this.executeAbility(action.abilityId, attackerStats, defenderStats);
          damage = abilityResult.damage;
          healing = abilityResult.healing;
          message = abilityResult.message;
          
          // Apply ability effects
          if (damage > 0) {
            defenderStats.health = Math.max(0, defenderStats.health - damage);
          }
          if (healing > 0) {
            attackerStats.health = Math.min(attackerStats.maxHealth, attackerStats.health + healing);
          }
        }
        break;

      case 'defend':
        // Defending reduces incoming damage next turn and restores some energy
        attackerStats.energy = Math.min(attackerStats.maxEnergy, attackerStats.energy + 10);
        message = 'Defending and recovering energy';
        break;

      case 'flee':
        // Fleeing ends the battle with the other player as winner
        message = 'Fled from battle';
        break;
    }

    return {
      playerId,
      action,
      damage,
      healing,
      message,
      timestamp: new Date()
    };
  }

  private calculateDamage(attackerStats: CreatureStats, defenderStats: CreatureStats): number {
    // Basic damage calculation: attack - defense with some randomness
    const baseDamage = Math.max(1, attackerStats.attack - defenderStats.defense);
    const randomMultiplier = 0.8 + Math.random() * 0.4; // 80% to 120%
    return Math.max(1, Math.floor(baseDamage * randomMultiplier)); // Ensure minimum 1 damage
  }

  private executeAbility(abilityId: string, attackerStats: CreatureStats, defenderStats: CreatureStats) {
    // Placeholder ability system - in a real implementation, this would
    // look up ability data and execute specific effects
    const abilities = {
      'energy_blast': { damage: 25, healing: 0, message: 'Used Energy Blast' },
      'heal': { damage: 0, healing: 20, message: 'Used Heal' },
      'power_strike': { damage: 35, healing: 0, message: 'Used Power Strike' }
    };

    return abilities[abilityId as keyof typeof abilities] || 
           { damage: 15, healing: 0, message: 'Used unknown ability' };
  }

  private checkBattleEnd(battle: ActiveBattle): BattleResult | null {
    // Check if all creatures of either player are fainted
    const player1Defeated = Object.values(battle.player1CreatureStats)
      .every(stats => stats.health <= 0);
    const player2Defeated = Object.values(battle.player2CreatureStats)
      .every(stats => stats.health <= 0);

    if (player1Defeated || player2Defeated) {
      const winner = player1Defeated ? battle.player2Id : battle.player1Id;
      const loser = player1Defeated ? battle.player1Id : battle.player2Id;

      return {
        winner,
        loser,
        rewards: this.calculateBattleRewards(winner, loser, battle),
        battleLog: battle.battleLog.map(turn => turn.message)
      };
    }

    return null;
  }

  private calculateBattleRewards(winner: string, loser: string, battle: ActiveBattle) {
    // Base rewards for winning
    const baseReward = {
      quantumEnergy: 50,
      experience: 100,
      materials: { 'quantum_dust': 2 }
    };

    // Bonus based on battle length and difficulty
    const turnBonus = Math.floor(battle.turnNumber / 5) * 10;
    
    return {
      quantumEnergy: baseReward.quantumEnergy + turnBonus,
      experience: baseReward.experience + turnBonus,
      materials: baseReward.materials
    };
  }

  private async awardBattleRewards(battleResult: BattleResult, battle: ActiveBattle): Promise<void> {
    try {
      const battleDuration = Math.floor((new Date().getTime() - battle.startedAt.getTime()) / 1000);
      
      // Use the BattleRewardsManager to handle all reward logic
      await this.battleRewardsManager.awardBattleRewards(
        battleResult.winner,
        battleResult.loser,
        battle.player1Id === battleResult.winner ? battle.player1Creatures : battle.player2Creatures,
        battle.player1Id === battleResult.loser ? battle.player1Creatures : battle.player2Creatures,
        battleDuration,
        battle.id
      );

      console.log(`Battle rewards awarded: ${battleResult.winner} defeated ${battleResult.loser}`);
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error));
    }
  }

  private async updatePlayerBattleState(playerId: string, battleId: string): Promise<void> {
    try {
      const gameState = await this.storageManager.loadGameState(playerId);
      if (gameState) {
        gameState.activeBattle = battleId;
        gameState.currentState = 'in_battle' as any;
        await this.storageManager.saveGameState(playerId, gameState);
      }
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error, playerId));
    }
  }

  private async clearPlayerBattleState(playerId: string): Promise<void> {
    try {
      const gameState = await this.storageManager.loadGameState(playerId);
      if (gameState) {
        gameState.activeBattle = undefined;
        gameState.currentState = 'exploring' as any;
        await this.storageManager.saveGameState(playerId, gameState);
      }
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error, playerId));
    }
  }
}