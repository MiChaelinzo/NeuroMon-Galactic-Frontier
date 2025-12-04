import { Context } from '@devvit/public-api';
import { GameSession, Player, Battle } from '../types/index.js';

export class StorageManager {
  private context: Context;

  constructor(context: Context) {
    this.context = context;
  }

  /**
   * Save player game state to Redis
   */
  async saveGameState(playerId: string, gameState: GameSession): Promise<void> {
    try {
      const key = `player:${playerId}:gamestate`;
      const serializedState = JSON.stringify({
        player: gameState.player,
        creatures: gameState.creatures,
        currentSystem: gameState.currentSystem,
        currentState: gameState.currentState,
        activeBattle: gameState.activeBattle,
        lastSaved: new Date().toISOString(),
        sessionStarted: gameState.sessionStarted.toISOString()
      });
      
      await this.context.redis.set(key, serializedState);
    } catch (error) {
      console.error('Failed to save game state:', error);
      throw new Error('Unable to save game progress');
    }
  }

  /**
   * Load player game state from Redis
   */
  async loadGameState(playerId: string): Promise<GameSession | null> {
    try {
      const key = `player:${playerId}:gamestate`;
      const serializedState = await this.context.redis.get(key);
      
      if (!serializedState) {
        return null;
      }

      const gameState = JSON.parse(serializedState);
      
      // Convert date strings back to Date objects
      gameState.player.createdAt = new Date(gameState.player.createdAt);
      gameState.player.lastActive = new Date(gameState.player.lastActive);
      gameState.lastSaved = new Date(gameState.lastSaved);
      gameState.sessionStarted = new Date(gameState.sessionStarted);
      
      // Safely handle creatures array
      if (gameState.creatures && Array.isArray(gameState.creatures)) {
        gameState.creatures.forEach((creature: any) => {
          creature.capturedAt = new Date(creature.capturedAt);
        });
      }

      return gameState;
    } catch (error) {
      console.error('Failed to load game state:', error);
      return null;
    }
  }

  /**
   * Create a new player with default values
   */
  async createNewPlayer(userId: string, username: string): Promise<Player> {
    const newPlayer: Player = {
      id: userId,
      username,
      level: 1,
      quantumEnergy: 100,
      discoveredSystems: ['starter-system'],
      createdAt: new Date(),
      lastActive: new Date()
    };

    return newPlayer;
  }

  /**
   * Save battle data to Redis
   */
  async saveBattle(battleId: string, battle: Battle): Promise<void> {
    try {
      const key = `battle:${battleId}`;
      const serializedBattle = JSON.stringify({
        ...battle,
        startedAt: battle.startedAt.toISOString(),
        completedAt: battle.completedAt?.toISOString(),
        // Handle ActiveBattle specific fields if they exist
        ...(('battleLog' in battle) && {
          battleLog: (battle as any).battleLog.map((turn: any) => ({
            ...turn,
            timestamp: turn.timestamp.toISOString()
          })),
          turnStartTime: (battle as any).turnStartTime.toISOString()
        })
      });
      
      await this.context.redis.set(key, serializedBattle);
      
      // Set expiration for completed battles (7 days)
      if (battle.completedAt) {
        await this.context.redis.expire(key, 7 * 24 * 60 * 60);
      }
    } catch (error) {
      console.error('Failed to save battle:', error);
      throw new Error('Unable to save battle data');
    }
  }

  /**
   * Load battle data from Redis
   */
  async loadBattle(battleId: string): Promise<Battle | null> {
    try {
      const key = `battle:${battleId}`;
      const serializedBattle = await this.context.redis.get(key);
      
      if (!serializedBattle) {
        return null;
      }

      const battle = JSON.parse(serializedBattle);
      
      // Convert date strings back to Date objects
      battle.startedAt = new Date(battle.startedAt);
      if (battle.completedAt) {
        battle.completedAt = new Date(battle.completedAt);
      }
      
      // Handle ActiveBattle specific fields if they exist
      if (battle.battleLog) {
        battle.battleLog.forEach((turn: any) => {
          turn.timestamp = new Date(turn.timestamp);
        });
      }
      if (battle.turnStartTime) {
        battle.turnStartTime = new Date(battle.turnStartTime);
      }

      return battle;
    } catch (error) {
      console.error('Failed to load battle:', error);
      return null;
    }
  }

  /**
   * Delete battle data from Redis
   */
  async deleteBattle(battleId: string): Promise<boolean> {
    try {
      const key = `battle:${battleId}`;
      const result = await this.context.redis.del(key);
      return result > 0;
    } catch (error) {
      console.error('Failed to delete battle:', error);
      return false;
    }
  }

  /**
   * Check if Redis connection is healthy
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.context.redis.set('health:check', 'ok');
      const result = await this.context.redis.get('health:check');
      return result === 'ok';
    } catch (error) {
      console.error('Redis health check failed:', error);
      return false;
    }
  }
}