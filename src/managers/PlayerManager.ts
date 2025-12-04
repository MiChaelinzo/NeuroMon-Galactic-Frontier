import { Context } from '@devvit/public-api';
import { Player, Creature, GameSession, GameState, RedditContext } from '../types/index.js';
import { StorageManager } from '../utils/storage.js';
import { CreatureGenerator } from '../utils/creatureGenerator.js';
import { ErrorHandler } from '../utils/errorHandler.js';

export interface CharacterCreationOptions {
  starterCreatureType: 'energy' | 'matter' | 'quantum';
  playerName?: string;
}

export interface PlayerProfile {
  player: Player;
  totalCreatures: number;
  totalBattlesWon: number;
  totalSystemsExplored: number;
  achievementCount: number;
  playtimeHours: number;
}

export class PlayerManager {
  private context: Context;
  private storageManager: StorageManager;

  constructor(context: Context) {
    this.context = context;
    this.storageManager = new StorageManager(context);
  }

  /**
   * Initialize a new player with character creation
   */
  async initializeNewPlayer(
    userId: string, 
    username: string, 
    options: CharacterCreationOptions,
    redditContext?: RedditContext | null
  ): Promise<GameSession> {
    try {
      // Check if player already exists
      const existingState = await this.storageManager.loadGameState(userId);
      if (existingState) {
        throw new Error('Player already exists. Use loadPlayer instead.');
      }

      // Create new player with Reddit context
      const player = await this.createPlayer(userId, username, redditContext);
      
      // Assign starter creature based on choice
      const starterCreature = await this.assignStarterCreature(userId, options.starterCreatureType);
      
      if (!starterCreature) {
        throw new Error('Failed to create starter creature');
      }

      // Create initial game session
      const gameSession: GameSession = {
        player,
        creatures: [starterCreature],
        currentSystem: 'starter-system',
        currentState: GameState.EXPLORING,
        lastSaved: new Date(),
        sessionStarted: new Date()
      };

      // Save initial game state
      await this.storageManager.saveGameState(userId, gameSession);
      
      // Track subreddit-specific game instance
      if (redditContext) {
        await this.trackSubredditPlayer(redditContext.subredditId, userId);
      }
      
      // Log player creation
      console.log(`New player created: ${username} (${userId}) with starter ${starterCreature.name}`);
      
      return gameSession;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Load existing player or create new one
   */
  async loadOrCreatePlayer(
    userId: string, 
    username: string, 
    options?: CharacterCreationOptions,
    redditContext?: RedditContext | null
  ): Promise<GameSession> {
    try {
      // Try to load existing player
      const existingState = await this.storageManager.loadGameState(userId);
      
      if (existingState) {
        // Update last active time and Reddit karma if context available
        existingState.player.lastActive = new Date();
        
        if (redditContext) {
          // Update Reddit karma and apply karma-based rewards
          const oldKarma = existingState.player.redditKarma || 0;
          existingState.player.redditKarma = redditContext.userKarma;
          existingState.player.subredditId = redditContext.subredditId;
          existingState.player.redditUserId = redditContext.userId;
          
          // Award bonus energy for karma milestones
          const karmaGained = redditContext.userKarma - oldKarma;
          if (karmaGained > 0) {
            const karmaBonus = this.calculateKarmaBonus(karmaGained);
            if (karmaBonus > 0) {
              existingState.player.quantumEnergy += karmaBonus;
              console.log(`Player ${userId} gained ${karmaBonus} energy from ${karmaGained} karma increase`);
            }
          }
        }
        
        await this.storageManager.saveGameState(userId, existingState);
        return existingState;
      }

      // Create new player if doesn't exist
      if (!options) {
        throw new Error('Character creation options required for new player');
      }

      return await this.initializeNewPlayer(userId, username, options, redditContext);
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Create a new player with default values
   */
  private async createPlayer(
    userId: string, 
    username: string,
    redditContext?: RedditContext | null
  ): Promise<Player> {
    // Calculate starting energy with karma bonus
    let startingEnergy = 150;
    
    if (redditContext && redditContext.userKarma > 0) {
      const karmaBonus = this.calculateKarmaBonus(redditContext.userKarma);
      startingEnergy += karmaBonus;
    }
    
    const player: Player = {
      id: userId,
      username,
      level: 1,
      quantumEnergy: startingEnergy,
      discoveredSystems: ['starter-system'],
      createdAt: new Date(),
      lastActive: new Date(),
      // Reddit integration fields
      redditKarma: redditContext?.userKarma,
      subredditId: redditContext?.subredditId,
      redditUserId: redditContext?.userId
    };

    return player;
  }

  /**
   * Calculate quantum energy bonus from Reddit karma
   */
  private calculateKarmaBonus(karma: number): number {
    // Tiered karma rewards
    if (karma >= 100000) return 500; // Diamond tier
    if (karma >= 50000) return 300;  // Platinum tier
    if (karma >= 10000) return 150;  // Gold tier
    if (karma >= 5000) return 75;    // Silver tier
    if (karma >= 1000) return 30;    // Bronze tier
    if (karma >= 100) return 10;     // Starter bonus
    return 0;
  }

  /**
   * Track player in subreddit-specific game instance
   */
  private async trackSubredditPlayer(subredditId: string, playerId: string): Promise<void> {
    try {
      const key = `subreddit:${subredditId}:players`;
      const existingPlayers = await this.context.redis.get(key);
      
      let playerList: string[] = [];
      if (existingPlayers) {
        playerList = JSON.parse(existingPlayers);
      }
      
      if (!playerList.includes(playerId)) {
        playerList.push(playerId);
        await this.context.redis.set(key, JSON.stringify(playerList));
      }
    } catch (error) {
      console.error('Failed to track subreddit player:', error);
      // Non-critical error, don't throw
    }
  }

  /**
   * Assign starter creature based on player choice
   */
  private async assignStarterCreature(
    userId: string, 
    creatureType: 'energy' | 'matter' | 'quantum'
  ): Promise<Creature | null> {
    const starterSpeciesMap = {
      'energy': 'voltaic-spark',
      'matter': 'crystal-mite',
      'quantum': 'void-wisp'
    };

    const speciesId = starterSpeciesMap[creatureType];
    if (!speciesId) {
      throw new Error(`Invalid starter creature type: ${creatureType}`);
    }

    // Generate starter creature at level 5 with guaranteed good stats
    const starterCreature = CreatureGenerator.generateCreature(speciesId, userId, 5);
    
    if (starterCreature) {
      // Give starter creature a slight stat boost
      starterCreature.stats.health = Math.floor(starterCreature.stats.health * 1.1);
      starterCreature.stats.maxHealth = starterCreature.stats.health;
      starterCreature.stats.attack = Math.floor(starterCreature.stats.attack * 1.1);
      starterCreature.stats.defense = Math.floor(starterCreature.stats.defense * 1.1);
      starterCreature.stats.energy = Math.floor(starterCreature.stats.energy * 1.1);
      starterCreature.stats.maxEnergy = starterCreature.stats.energy;
      
      // Set a default nickname
      starterCreature.nickname = `${starterCreature.name}`;
    }

    return starterCreature;
  }

  /**
   * Update player level and handle level-up rewards
   */
  async updatePlayerLevel(userId: string, newLevel: number): Promise<Player> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      const oldLevel = gameState.player.level;
      gameState.player.level = newLevel;
      
      // Calculate level-up rewards
      const levelDifference = newLevel - oldLevel;
      if (levelDifference > 0) {
        const energyReward = levelDifference * 50; // 50 energy per level
        gameState.player.quantumEnergy += energyReward;
        
        console.log(`Player ${userId} leveled up to ${newLevel}, gained ${energyReward} quantum energy`);
      }

      gameState.player.lastActive = new Date();
      await this.storageManager.saveGameState(userId, gameState);
      
      return gameState.player;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw error; // Throw original error to preserve specific error messages
    }
  }

  /**
   * Manage quantum energy transactions
   */
  async updateQuantumEnergy(
    userId: string, 
    amount: number, 
    reason: string = 'Unknown'
  ): Promise<number> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      const oldEnergy = gameState.player.quantumEnergy;
      
      // Check if player has enough energy for negative transactions
      if (amount < 0 && oldEnergy < Math.abs(amount)) {
        throw new Error(`Insufficient quantum energy. Need ${Math.abs(amount)}, have ${oldEnergy}`);
      }

      const newEnergy = Math.max(0, oldEnergy + amount);
      gameState.player.quantumEnergy = newEnergy;
      gameState.player.lastActive = new Date();
      
      await this.storageManager.saveGameState(userId, gameState);
      
      console.log(`Player ${userId} quantum energy: ${oldEnergy} -> ${newEnergy} (${reason})`);
      
      return newEnergy;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw error; // Throw original error to preserve specific error messages
    }
  }

  /**
   * Add discovered star system to player's list
   */
  async addDiscoveredSystem(userId: string, systemId: string): Promise<string[]> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      if (!gameState.player.discoveredSystems.includes(systemId)) {
        gameState.player.discoveredSystems.push(systemId);
        gameState.player.lastActive = new Date();
        
        // Award discovery bonus
        const discoveryBonus = 25;
        gameState.player.quantumEnergy += discoveryBonus;
        
        await this.storageManager.saveGameState(userId, gameState);
        
        console.log(`Player ${userId} discovered system ${systemId}, gained ${discoveryBonus} energy`);
      }

      return gameState.player.discoveredSystems;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Get player profile with statistics
   */
  async getPlayerProfile(userId: string): Promise<PlayerProfile | null> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        return null;
      }

      // Calculate playtime (simplified - based on creation date)
      const playtimeMs = Date.now() - gameState.player.createdAt.getTime();
      const playtimeHours = Math.floor(playtimeMs / (1000 * 60 * 60));

      const profile: PlayerProfile = {
        player: gameState.player,
        totalCreatures: gameState.creatures.length,
        totalBattlesWon: 0, // Will be implemented with battle system
        totalSystemsExplored: gameState.player.discoveredSystems.length,
        achievementCount: 0, // Will be implemented with achievement system
        playtimeHours
      };

      return profile;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      return null;
    }
  }

  /**
   * Check if player can afford a quantum energy cost
   */
  async canAfford(userId: string, cost: number): Promise<boolean> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        return false;
      }

      return gameState.player.quantumEnergy >= cost;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get player's current quantum energy
   */
  async getQuantumEnergy(userId: string): Promise<number> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        return 0;
      }

      return gameState.player.quantumEnergy;
    } catch (error) {
      return 0;
    }
  }

  /**
   * Regenerate quantum energy over time (passive income)
   */
  async regenerateQuantumEnergy(userId: string): Promise<number> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        return 0;
      }

      const now = new Date();
      const lastActive = gameState.player.lastActive;
      const timeDiffHours = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60);
      
      // Regenerate 10 energy per hour, max 200 energy from regeneration
      const regenAmount = Math.min(200, Math.floor(timeDiffHours * 10));
      
      if (regenAmount > 0) {
        gameState.player.quantumEnergy += regenAmount;
        gameState.player.lastActive = now;
        
        await this.storageManager.saveGameState(userId, gameState);
        
        console.log(`Player ${userId} regenerated ${regenAmount} quantum energy`);
      }

      return gameState.player.quantumEnergy;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      return 0;
    }
  }
}