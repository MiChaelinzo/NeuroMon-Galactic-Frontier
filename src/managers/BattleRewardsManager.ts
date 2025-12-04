import { Context } from '@devvit/public-api';
import { 
  Creature, 
  Player, 
  GameSession,
  CreatureRarity 
} from '../types/index.js';
import { StorageManager } from '../utils/storage.js';
import { CreatureManager } from './CreatureManager.js';
import { PlayerManager } from './PlayerManager.js';
import { ErrorHandler } from '../utils/errorHandler.js';

export interface BattleRewards {
  quantumEnergy: number;
  experience: number;
  materials: Record<string, number>;
  creatureExperience: Record<string, number>;
  levelUps: string[]; // creature IDs that leveled up
  playerLevelUp?: boolean;
}

export interface BattleRankingEntry {
  playerId: string;
  username: string;
  wins: number;
  losses: number;
  winRate: number;
  totalBattles: number;
  ranking: number;
  lastBattleDate: Date;
}

export interface PlayerBattleHistory {
  playerId: string;
  totalBattles: number;
  wins: number;
  losses: number;
  winStreak: number;
  longestWinStreak: number;
  totalDamageDealt: number;
  totalDamageReceived: number;
  favoriteCreature?: string;
  recentBattles: BattleHistoryEntry[];
}

export interface BattleHistoryEntry {
  battleId: string;
  opponentId: string;
  opponentUsername: string;
  result: 'win' | 'loss' | 'draw';
  creaturesUsed: string[];
  rewards: BattleRewards;
  battleDate: Date;
  battleDuration: number; // in seconds
}

export class BattleRewardsManager {
  private context: Context;
  private storageManager: StorageManager;
  private creatureManager: CreatureManager;
  private playerManager: PlayerManager;

  constructor(context: Context) {
    this.context = context;
    this.storageManager = new StorageManager(context);
    this.creatureManager = new CreatureManager(context);
    this.playerManager = new PlayerManager(context);
  }

  /**
   * Calculate and award battle rewards to the winner
   */
  async awardBattleRewards(
    winnerId: string,
    loserId: string,
    winnerCreatureIds: string[],
    loserCreatureIds: string[],
    battleDuration: number,
    battleId: string
  ): Promise<BattleRewards> {
    try {
      const winnerState = await this.storageManager.loadGameState(winnerId);
      const loserState = await this.storageManager.loadGameState(loserId);
      
      if (!winnerState || !loserState) {
        const error = new Error('Player state not found');
        const gameError = ErrorHandler.handleError(error, winnerId);
        throw new Error(ErrorHandler.getUserMessage(gameError));
      }

      // Calculate base rewards
      const baseRewards = this.calculateBaseRewards(
        winnerState.player.level,
        loserState.player.level,
        battleDuration
      );

      // Calculate creature experience rewards
      const creatureExperience = await this.calculateCreatureExperience(
        winnerId,
        winnerCreatureIds,
        baseRewards.experience
      );

      // Apply experience and check for level ups
      const levelUps = await this.applyCreatureExperience(winnerId, creatureExperience);

      // Check for player level up
      const playerLevelUp = await this.checkPlayerLevelUp(winnerId, baseRewards.experience);

      // Award quantum energy and materials
      await this.playerManager.updateQuantumEnergy(
        winnerId,
        baseRewards.quantumEnergy,
        'Battle victory'
      );

      // Award consolation rewards to loser
      await this.awardConsolationRewards(loserId, baseRewards);

      // Update battle history
      await this.updateBattleHistory(winnerId, loserId, 'win', winnerCreatureIds, baseRewards, battleId, battleDuration);
      await this.updateBattleHistory(loserId, winnerId, 'loss', loserCreatureIds, baseRewards, battleId, battleDuration);

      // Update rankings
      await this.updatePlayerRanking(winnerId, true);
      await this.updatePlayerRanking(loserId, false);

      const rewards: BattleRewards = {
        ...baseRewards,
        creatureExperience,
        levelUps,
        playerLevelUp
      };

      console.log(`Battle rewards awarded to ${winnerId}:`, rewards);
      return rewards;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, winnerId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Get player's battle history
   */
  async getPlayerBattleHistory(playerId: string): Promise<PlayerBattleHistory> {
    try {
      const key = `battle_history:${playerId}`;
      const historyData = await this.context.redis.get(key);
      
      if (!historyData) {
        return this.createEmptyBattleHistory(playerId);
      }

      const history = JSON.parse(historyData);
      
      // Convert date strings back to Date objects
      if (history.recentBattles && Array.isArray(history.recentBattles)) {
        history.recentBattles.forEach((battle: any) => {
          battle.battleDate = new Date(battle.battleDate);
        });
      }

      return history;
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error, playerId));
      return this.createEmptyBattleHistory(playerId);
    }
  }

  /**
   * Get global battle rankings
   */
  async getBattleRankings(limit: number = 50): Promise<BattleRankingEntry[]> {
    try {
      const key = 'battle_rankings';
      const rankingsData = await this.context.redis.get(key);
      
      if (!rankingsData) {
        return [];
      }

      const rankings = JSON.parse(rankingsData);
      
      // Convert date strings back to Date objects
      if (rankings && Array.isArray(rankings)) {
        rankings.forEach((entry: any) => {
          entry.lastBattleDate = new Date(entry.lastBattleDate);
        });
      }

      return rankings.slice(0, limit);
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error));
      return [];
    }
  }

  /**
   * Get player's current ranking
   */
  async getPlayerRanking(playerId: string): Promise<BattleRankingEntry | null> {
    try {
      const rankings = await this.getBattleRankings(1000); // Get more entries to find player
      return rankings.find(entry => entry.playerId === playerId) || null;
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error, playerId));
      return null;
    }
  }

  /**
   * Calculate experience required for next level
   */
  calculateExperienceToNextLevel(currentLevel: number): number {
    // Exponential growth: level^2 * 100
    return Math.floor(Math.pow(currentLevel + 1, 2) * 100);
  }

  /**
   * Calculate creature experience required for next level
   */
  calculateCreatureExperienceToNextLevel(currentLevel: number): number {
    // Creature leveling is faster than player leveling
    return Math.floor(Math.pow(currentLevel + 1, 1.8) * 50);
  }

  /**
   * Private helper methods
   */
  private calculateBaseRewards(winnerLevel: number, loserLevel: number, battleDuration: number) {
    // Base rewards scale with opponent level difference
    const levelDifference = Math.max(1, loserLevel - winnerLevel + 1);
    const difficultyMultiplier = Math.max(0.5, Math.min(2.0, levelDifference / 5));
    
    // Duration bonus (longer battles give more rewards, up to a point)
    const durationBonus = Math.min(1.5, 1 + (battleDuration / 300)); // Max 50% bonus for 5+ minute battles
    
    const baseQuantumEnergy = Math.floor(50 * difficultyMultiplier * durationBonus);
    const baseExperience = Math.floor(100 * difficultyMultiplier * durationBonus);
    
    return {
      quantumEnergy: baseQuantumEnergy,
      experience: baseExperience,
      materials: {
        'quantum_dust': Math.floor(2 * difficultyMultiplier),
        'neural_fragments': Math.floor(1 * difficultyMultiplier)
      }
    };
  }

  private async calculateCreatureExperience(
    playerId: string,
    creatureIds: string[],
    totalExperience: number
  ): Promise<Record<string, number>> {
    const creatureExperience: Record<string, number> = {};
    
    // Distribute experience among participating creatures
    const experiencePerCreature = Math.floor(totalExperience / creatureIds.length);
    
    for (const creatureId of creatureIds) {
      const creature = await this.creatureManager.getCreature(playerId, creatureId);
      if (creature) {
        // Bonus experience for lower level creatures
        const levelBonus = Math.max(1, (50 - creature.level) / 50);
        creatureExperience[creatureId] = Math.floor(experiencePerCreature * levelBonus);
      }
    }
    
    return creatureExperience;
  }

  private async applyCreatureExperience(
    playerId: string,
    creatureExperience: Record<string, number>
  ): Promise<string[]> {
    const levelUps: string[] = [];
    const gameState = await this.storageManager.loadGameState(playerId);
    
    if (!gameState) {
      return levelUps;
    }

    for (const [creatureId, experience] of Object.entries(creatureExperience)) {
      const creature = gameState.creatures.find(c => c.id === creatureId);
      if (creature) {
        creature.experience += experience;
        
        // Check for level up
        const requiredExp = this.calculateCreatureExperienceToNextLevel(creature.level);
        if (creature.experience >= requiredExp) {
          creature.level++;
          creature.experience -= requiredExp;
          creature.experienceToNext = this.calculateCreatureExperienceToNextLevel(creature.level);
          
          // Increase stats on level up
          this.applyCreatureLevelUpStats(creature);
          levelUps.push(creatureId);
          
          console.log(`Creature ${creature.name} leveled up to ${creature.level}`);
        } else {
          creature.experienceToNext = requiredExp - creature.experience;
        }
      }
    }

    // Save updated game state
    await this.storageManager.saveGameState(playerId, gameState);
    return levelUps;
  }

  private applyCreatureLevelUpStats(creature: Creature): void {
    // Increase stats by 5-10% on level up
    const statIncrease = 0.05 + Math.random() * 0.05; // 5-10%
    
    creature.stats.maxHealth = Math.floor(creature.stats.maxHealth * (1 + statIncrease));
    creature.stats.health = creature.stats.maxHealth; // Full heal on level up
    creature.stats.attack = Math.floor(creature.stats.attack * (1 + statIncrease));
    creature.stats.defense = Math.floor(creature.stats.defense * (1 + statIncrease));
    creature.stats.speed = Math.floor(creature.stats.speed * (1 + statIncrease));
    creature.stats.maxEnergy = Math.floor(creature.stats.maxEnergy * (1 + statIncrease));
    creature.stats.energy = creature.stats.maxEnergy; // Full energy on level up
  }

  private async checkPlayerLevelUp(playerId: string, experience: number): Promise<boolean> {
    try {
      const gameState = await this.storageManager.loadGameState(playerId);
      if (!gameState) {
        return false;
      }

      // For now, just award the experience to quantum energy
      // In a full implementation, this would track player experience separately
      await this.playerManager.updateQuantumEnergy(playerId, experience, 'Battle experience bonus');
      
      return false; // No player leveling implemented yet
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error, playerId));
      return false;
    }
  }

  private async awardConsolationRewards(loserId: string, baseRewards: any): Promise<void> {
    try {
      // Losers get 30% of the quantum energy as consolation
      const consolationEnergy = Math.floor(baseRewards.quantumEnergy * 0.3);
      await this.playerManager.updateQuantumEnergy(
        loserId,
        consolationEnergy,
        'Battle participation'
      );
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error, loserId));
    }
  }

  private async updateBattleHistory(
    playerId: string,
    opponentId: string,
    result: 'win' | 'loss',
    creaturesUsed: string[],
    rewards: any,
    battleId: string,
    battleDuration: number
  ): Promise<void> {
    try {
      const history = await this.getPlayerBattleHistory(playerId);
      const opponentState = await this.storageManager.loadGameState(opponentId);
      
      const battleEntry: BattleHistoryEntry = {
        battleId,
        opponentId,
        opponentUsername: opponentState?.player.username || 'Unknown',
        result,
        creaturesUsed,
        rewards: rewards as BattleRewards,
        battleDate: new Date(),
        battleDuration
      };

      // Update statistics
      history.totalBattles++;
      if (result === 'win') {
        history.wins++;
        history.winStreak++;
        history.longestWinStreak = Math.max(history.longestWinStreak, history.winStreak);
      } else {
        history.losses++;
        history.winStreak = 0;
      }

      // Add to recent battles (keep last 20)
      if (!history.recentBattles) {
        history.recentBattles = [];
      }
      history.recentBattles.unshift(battleEntry);
      if (history.recentBattles.length > 20) {
        history.recentBattles = history.recentBattles.slice(0, 20);
      }

      // Save updated history
      const key = `battle_history:${playerId}`;
      const serializedHistory = JSON.stringify({
        ...history,
        recentBattles: history.recentBattles.map(battle => ({
          ...battle,
          battleDate: battle.battleDate.toISOString()
        }))
      });
      
      await this.context.redis.set(key, serializedHistory);
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error, playerId));
    }
  }

  private async updatePlayerRanking(playerId: string, won: boolean): Promise<void> {
    try {
      const rankings = await this.getBattleRankings(1000);
      const gameState = await this.storageManager.loadGameState(playerId);
      
      if (!gameState) {
        return;
      }

      let playerEntry = rankings.find(entry => entry.playerId === playerId);
      
      if (!playerEntry) {
        playerEntry = {
          playerId,
          username: gameState.player.username,
          wins: 0,
          losses: 0,
          winRate: 0,
          totalBattles: 0,
          ranking: rankings.length + 1,
          lastBattleDate: new Date()
        };
        rankings.push(playerEntry);
      }

      // Update stats
      playerEntry.totalBattles++;
      if (won) {
        playerEntry.wins++;
      } else {
        playerEntry.losses++;
      }
      playerEntry.winRate = playerEntry.wins / playerEntry.totalBattles;
      playerEntry.lastBattleDate = new Date();

      // Sort rankings by win rate (minimum 5 battles to be ranked)
      rankings.sort((a, b) => {
        if (a.totalBattles < 5 && b.totalBattles < 5) {
          return b.totalBattles - a.totalBattles;
        }
        if (a.totalBattles < 5) return 1;
        if (b.totalBattles < 5) return -1;
        
        if (Math.abs(a.winRate - b.winRate) < 0.01) {
          return b.totalBattles - a.totalBattles;
        }
        return b.winRate - a.winRate;
      });

      // Update ranking positions
      rankings.forEach((entry, index) => {
        entry.ranking = index + 1;
      });

      // Save updated rankings
      const key = 'battle_rankings';
      const serializedRankings = JSON.stringify(
        rankings.map(entry => ({
          ...entry,
          lastBattleDate: entry.lastBattleDate.toISOString()
        }))
      );
      
      await this.context.redis.set(key, serializedRankings);
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error, playerId));
    }
  }

  private createEmptyBattleHistory(playerId: string): PlayerBattleHistory {
    return {
      playerId,
      totalBattles: 0,
      wins: 0,
      losses: 0,
      winStreak: 0,
      longestWinStreak: 0,
      totalDamageDealt: 0,
      totalDamageReceived: 0,
      recentBattles: []
    };
  }
}