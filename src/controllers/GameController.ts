import { Context } from '@devvit/public-api';
import { GameSession, GameAction, Player, RedditContext } from '../types/index.js';
import { StorageManager } from '../utils/storage.js';
import { PlayerManager, CharacterCreationOptions } from '../managers/PlayerManager.js';
import { ErrorHandler, ErrorType } from '../utils/errorHandler.js';

export class GameController {
  private context: Context;
  private storageManager: StorageManager;
  private playerManager: PlayerManager;

  constructor(context: Context) {
    this.context = context;
    this.storageManager = new StorageManager(context);
    this.playerManager = new PlayerManager(context);
  }

  /**
   * Extract Reddit context from Devvit context
   */
  async getRedditContext(): Promise<RedditContext | null> {
    try {
      // Get context information from Devvit
      const subreddit = await this.context.reddit.getCurrentSubreddit();
      const user = await this.context.reddit.getCurrentUser();
      
      if (!subreddit || !user) {
        return null;
      }

      // Get post ID from context (if available)
      const postId = this.context.postId || 'unknown';

      // Get user karma
      const userInfo = await this.context.reddit.getUserById(user.id);
      const karma = (userInfo?.linkKarma || 0) + (userInfo?.commentKarma || 0);

      // Check if user is moderator
      let isModerator = false;
      try {
        const moderators = await subreddit.getModerators({ username: user.username }).all();
        isModerator = moderators.some(mod => mod.username === user.username);
      } catch (error) {
        // If we can't check moderator status, assume false
        isModerator = false;
      }

      const redditContext: RedditContext = {
        subredditName: subreddit.name,
        subredditId: subreddit.id,
        postId: postId,
        userId: user.id,
        username: user.username,
        userKarma: karma,
        isModerator,
        isSubscriber: true // Assume true if they can interact with the post
      };

      return redditContext;
    } catch (error) {
      console.error('Failed to extract Reddit context:', error);
      return null;
    }
  }

  /**
   * Initialize or load game state for a player
   */
  async initializeGame(
    userId: string, 
    username: string, 
    options?: CharacterCreationOptions
  ): Promise<GameSession> {
    try {
      // Get Reddit context
      const redditContext = await this.getRedditContext();
      
      // Regenerate quantum energy for returning players
      await this.playerManager.regenerateQuantumEnergy(userId);
      
      // Load or create player with Reddit context
      const gameSession = await this.playerManager.loadOrCreatePlayer(
        userId, 
        username, 
        options,
        redditContext
      );
      
      return gameSession;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Create a new player with character creation
   */
  async createNewPlayer(
    userId: string, 
    username: string, 
    options: CharacterCreationOptions
  ): Promise<GameSession> {
    try {
      // Get Reddit context
      const redditContext = await this.getRedditContext();
      
      return await this.playerManager.initializeNewPlayer(userId, username, options, redditContext);
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Process game actions
   */
  async processAction(userId: string, action: GameAction): Promise<GameSession> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      
      if (!gameState) {
        throw new Error('Game state not found. Please refresh the page.');
      }

      // Process different action types
      switch (action.type) {
        case 'EXPLORE_SYSTEM':
          // Check if player can afford exploration cost
          const canAfford = await this.playerManager.canAfford(userId, action.energyCost);
          if (!canAfford) {
            throw new Error('Insufficient quantum energy for exploration');
          }
          
          // Deduct energy cost
          await this.playerManager.updateQuantumEnergy(userId, -action.energyCost, 'System exploration');
          
          // Placeholder for exploration logic (will be implemented in later tasks)
          console.log(`Player ${userId} exploring system ${action.systemId}`);
          break;
          
        case 'CAPTURE_CREATURE':
          // Placeholder for creature capture logic
          console.log(`Player ${userId} attempting to capture creature ${action.creatureId}`);
          break;
          
        case 'START_BATTLE':
          // Placeholder for battle initiation logic
          console.log(`Player ${userId} starting battle with ${action.opponentId}`);
          break;
          
        case 'EVOLVE_CREATURE':
          // Placeholder for evolution logic
          console.log(`Player ${userId} evolving creature ${action.creatureId}`);
          break;
          
        case 'JOIN_ALLIANCE':
          // Placeholder for alliance logic
          console.log(`Player ${userId} joining alliance ${action.allianceId}`);
          break;
          
        default:
          throw new Error('Unknown action type');
      }

      // Get updated game state after action processing
      const updatedGameState = await this.storageManager.loadGameState(userId);
      if (!updatedGameState) {
        throw new Error('Failed to retrieve updated game state');
      }

      return updatedGameState;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Get current game state for a player
   */
  async getGameState(userId: string): Promise<GameSession | null> {
    try {
      return await this.storageManager.loadGameState(userId);
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      return null;
    }
  }

  /**
   * Get player profile with statistics
   */
  async getPlayerProfile(userId: string) {
    try {
      return await this.playerManager.getPlayerProfile(userId);
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      return null;
    }
  }

  /**
   * Update player's quantum energy
   */
  async updateQuantumEnergy(userId: string, amount: number, reason: string = 'Manual update') {
    try {
      return await this.playerManager.updateQuantumEnergy(userId, amount, reason);
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Add discovered system to player's progress
   */
  async addDiscoveredSystem(userId: string, systemId: string) {
    try {
      return await this.playerManager.addDiscoveredSystem(userId, systemId);
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw new Error(ErrorHandler.getUserMessage(gameError));
    }
  }

  /**
   * Check system health
   */
  async healthCheck(): Promise<boolean> {
    try {
      return await this.storageManager.healthCheck();
    } catch (error) {
      ErrorHandler.logError(ErrorHandler.handleError(error));
      return false;
    }
  }
}