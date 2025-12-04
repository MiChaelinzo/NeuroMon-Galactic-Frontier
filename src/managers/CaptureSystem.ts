import { Context } from '@devvit/public-api';
import { 
  Creature, 
  Player, 
  CreatureRarity, 
  CreatureType,
  GameSession 
} from '../types/index.js';
import { StorageManager } from '../utils/storage.js';
import { PlayerManager } from './PlayerManager.js';
import { CreatureManager } from './CreatureManager.js';
import { ErrorHandler } from '../utils/errorHandler.js';

export interface NeuralLinkAttempt {
  success: boolean;
  creature?: Creature;
  linkStrength: number;
  energyUsed: number;
  bondingProgress: number;
  attemptsUsed: number;
  maxAttempts: number;
  message: string;
  nextAttemptCost?: number;
}

export interface CaptureSession {
  creatureId: string;
  playerId: string;
  creature: Creature;
  attemptsUsed: number;
  maxAttempts: number;
  bondingProgress: number;
  energySpent: number;
  startedAt: Date;
  lastAttemptAt?: Date;
  isActive: boolean;
}

export interface TamingProgress {
  creature: Creature;
  bondLevel: number;
  trustPoints: number;
  maxTrustPoints: number;
  tamingStage: 'wild' | 'wary' | 'neutral' | 'friendly' | 'bonded';
  specialAbilitiesUnlocked: string[];
  timeToNextStage: number;
}

export interface CaptureModifiers {
  rarityModifier: number;
  levelModifier: number;
  typeAffinityModifier: number;
  shinyModifier: number;
  playerExperienceModifier: number;
  environmentModifier: number;
}

export class CaptureSystem {
  private context: Context;
  private storageManager: StorageManager;
  private playerManager: PlayerManager;
  private creatureManager: CreatureManager;
  private activeSessions: Map<string, CaptureSession> = new Map();

  constructor(context: Context) {
    this.context = context;
    this.storageManager = new StorageManager(context);
    this.playerManager = new PlayerManager(context);
    this.creatureManager = new CreatureManager(context);
  }

  /**
   * Initiate capture session for a wild creature
   */
  async initiateCaptureSession(
    userId: string, 
    wildCreature: Creature,
    systemId: string
  ): Promise<CaptureSession> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      // Check if player already has an active capture session
      const existingSession = this.activeSessions.get(userId);
      if (existingSession && existingSession.isActive) {
        throw new Error('You already have an active capture session. Complete or abandon it first.');
      }

      // Calculate max attempts based on creature rarity and player level
      const maxAttempts = this.calculateMaxAttempts(wildCreature, gameState.player);

      const session: CaptureSession = {
        creatureId: wildCreature.id,
        playerId: userId,
        creature: { ...wildCreature },
        attemptsUsed: 0,
        maxAttempts,
        bondingProgress: 0,
        energySpent: 0,
        startedAt: new Date(),
        isActive: true
      };

      this.activeSessions.set(userId, session);
      
      console.log(`Capture session initiated for ${wildCreature.name} by player ${userId}`);
      return session;

    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw error; // Throw original error to preserve specific error messages
    }
  }

  /**
   * Attempt to establish neural link with wild creature
   */
  async attemptNeuralLink(
    userId: string,
    useEnhancedMethod: boolean = false
  ): Promise<NeuralLinkAttempt> {
    try {
      const session = this.activeSessions.get(userId);
      if (!session || !session.isActive) {
        throw new Error('No active capture session found');
      }

      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      // Calculate energy cost
      const baseCost = this.calculateBaseCaptureEnergy(session.creature);
      const enhancedCost = useEnhancedMethod ? baseCost * 2 : 0;
      const totalCost = baseCost + enhancedCost;

      // Check if player has enough energy
      if (gameState.player.quantumEnergy < totalCost) {
        return {
          success: false,
          linkStrength: 0,
          energyUsed: 0,
          bondingProgress: session.bondingProgress,
          attemptsUsed: session.attemptsUsed,
          maxAttempts: session.maxAttempts,
          message: `Insufficient quantum energy. Need ${totalCost}, have ${gameState.player.quantumEnergy}`,
          nextAttemptCost: totalCost
        };
      }

      // Consume energy
      await this.playerManager.updateQuantumEnergy(userId, -totalCost, `Neural link attempt on ${session.creature.name}`);

      // Update session
      session.attemptsUsed++;
      session.energySpent += totalCost;
      session.lastAttemptAt = new Date();

      // Calculate capture probability
      const modifiers = this.calculateCaptureModifiers(session.creature, gameState.player, useEnhancedMethod);
      const captureRate = this.calculateFinalCaptureRate(modifiers, session.bondingProgress);
      
      // Roll for success
      const linkRoll = Math.random();
      const success = linkRoll < captureRate;

      if (success) {
        // Successful capture - establish neural link
        const capturedCreature = await this.establishNeuralLink(session, gameState.player);
        
        // Add to player's collection
        await this.creatureManager.addCreature(userId, capturedCreature);
        
        // End session
        session.isActive = false;
        this.activeSessions.delete(userId);

        return {
          success: true,
          creature: capturedCreature,
          linkStrength: captureRate,
          energyUsed: totalCost,
          bondingProgress: 100,
          attemptsUsed: session.attemptsUsed,
          maxAttempts: session.maxAttempts,
          message: `Neural link established! ${capturedCreature.name} has joined your collection.`
        };

      } else {
        // Failed attempt - increase bonding progress
        const progressGain = this.calculateBondingProgress(modifiers, useEnhancedMethod);
        session.bondingProgress = Math.min(90, session.bondingProgress + progressGain);

        // Check if out of attempts
        if (session.attemptsUsed >= session.maxAttempts) {
          session.isActive = false;
          this.activeSessions.delete(userId);
          
          return {
            success: false,
            linkStrength: captureRate,
            energyUsed: totalCost,
            bondingProgress: session.bondingProgress,
            attemptsUsed: session.attemptsUsed,
            maxAttempts: session.maxAttempts,
            message: `Neural link failed! ${session.creature.name} has escaped after ${session.maxAttempts} attempts.`
          };
        }

        const nextCost = this.calculateBaseCaptureEnergy(session.creature);
        return {
          success: false,
          linkStrength: captureRate,
          energyUsed: totalCost,
          bondingProgress: session.bondingProgress,
          attemptsUsed: session.attemptsUsed,
          maxAttempts: session.maxAttempts,
          message: `Neural link attempt failed, but ${session.creature.name} is becoming more receptive. Bonding progress: ${Math.floor(session.bondingProgress)}%`,
          nextAttemptCost: nextCost
        };
      }

    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      
      return {
        success: false,
        linkStrength: 0,
        energyUsed: 0,
        bondingProgress: 0,
        attemptsUsed: 0,
        maxAttempts: 0,
        message: ErrorHandler.getUserMessage(gameError)
      };
    }
  }

  /**
   * Abandon current capture session
   */
  async abandonCaptureSession(userId: string): Promise<boolean> {
    try {
      const session = this.activeSessions.get(userId);
      if (!session || !session.isActive) {
        return false;
      }

      session.isActive = false;
      this.activeSessions.delete(userId);
      
      console.log(`Player ${userId} abandoned capture session for ${session.creature.name}`);
      return true;

    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      return false;
    }
  }

  /**
   * Get current capture session status
   */
  getCaptureSession(userId: string): CaptureSession | null {
    const session = this.activeSessions.get(userId);
    return session && session.isActive ? session : null;
  }

  /**
   * Calculate maximum capture attempts based on creature and player
   */
  private calculateMaxAttempts(creature: Creature, player: Player): number {
    const baseAttempts = {
      [CreatureRarity.COMMON]: 5,
      [CreatureRarity.UNCOMMON]: 4,
      [CreatureRarity.RARE]: 3,
      [CreatureRarity.EPIC]: 2,
      [CreatureRarity.LEGENDARY]: 1
    };

    let maxAttempts = baseAttempts[creature.rarity];

    // Player level bonus (every 10 levels adds 1 attempt)
    maxAttempts += Math.floor(player.level / 10);

    // Shiny creatures get one less attempt
    if (creature.isShiny) {
      maxAttempts = Math.max(1, maxAttempts - 1);
    }

    return maxAttempts;
  }

  /**
   * Calculate base energy cost for capture attempt
   */
  private calculateBaseCaptureEnergy(creature: Creature): number {
    const baseCosts = {
      [CreatureRarity.COMMON]: 15,
      [CreatureRarity.UNCOMMON]: 25,
      [CreatureRarity.RARE]: 40,
      [CreatureRarity.EPIC]: 60,
      [CreatureRarity.LEGENDARY]: 100
    };

    let cost = baseCosts[creature.rarity];
    
    // Level scaling
    cost += creature.level * 2;
    
    // Shiny multiplier
    if (creature.isShiny) {
      cost = Math.floor(cost * 1.5);
    }

    return cost;
  }

  /**
   * Calculate all capture modifiers
   */
  private calculateCaptureModifiers(
    creature: Creature, 
    player: Player, 
    useEnhanced: boolean
  ): CaptureModifiers {
    // Rarity modifier (harder for rarer creatures)
    const rarityModifiers = {
      [CreatureRarity.COMMON]: 1.0,
      [CreatureRarity.UNCOMMON]: 0.8,
      [CreatureRarity.RARE]: 0.6,
      [CreatureRarity.EPIC]: 0.4,
      [CreatureRarity.LEGENDARY]: 0.2
    };

    // Level difference modifier
    const levelDiff = player.level - creature.level;
    const levelModifier = Math.max(0.3, 1.0 + (levelDiff * 0.05));

    // Type affinity (players get better at capturing certain types over time)
    const typeAffinityModifier = 1.0; // TODO: Implement based on player's creature collection

    // Shiny modifier
    const shinyModifier = creature.isShiny ? 0.5 : 1.0;

    // Player experience modifier (based on total creatures captured)
    const experienceModifier = Math.min(1.5, 1.0 + (player.level * 0.01));

    // Environment modifier (could be based on current system)
    const environmentModifier = 1.0;

    return {
      rarityModifier: rarityModifiers[creature.rarity],
      levelModifier,
      typeAffinityModifier,
      shinyModifier,
      playerExperienceModifier: experienceModifier,
      environmentModifier
    };
  }

  /**
   * Calculate final capture rate with all modifiers
   */
  private calculateFinalCaptureRate(modifiers: CaptureModifiers, bondingProgress: number): number {
    // Base capture rate
    let captureRate = 0.3; // 30% base

    // Apply all modifiers
    captureRate *= modifiers.rarityModifier;
    captureRate *= modifiers.levelModifier;
    captureRate *= modifiers.typeAffinityModifier;
    captureRate *= modifiers.shinyModifier;
    captureRate *= modifiers.playerExperienceModifier;
    captureRate *= modifiers.environmentModifier;

    // Bonding progress bonus (up to +40% at 90% bonding)
    const bondingBonus = (bondingProgress / 100) * 0.4;
    captureRate += bondingBonus;

    // Ensure rate is between 5% and 95%
    return Math.max(0.05, Math.min(0.95, captureRate));
  }

  /**
   * Calculate bonding progress gain from failed attempt
   */
  private calculateBondingProgress(modifiers: CaptureModifiers, useEnhanced: boolean): number {
    let baseProgress = 15; // 15% base progress per attempt

    // Enhanced method gives more progress
    if (useEnhanced) {
      baseProgress *= 1.5;
    }

    // Rarer creatures bond slower
    baseProgress *= modifiers.rarityModifier;

    // Player experience helps
    baseProgress *= modifiers.playerExperienceModifier;

    return Math.max(5, Math.min(30, baseProgress));
  }

  /**
   * Establish neural link and finalize creature capture
   */
  private async establishNeuralLink(session: CaptureSession, player: Player): Promise<Creature> {
    const creature = { ...session.creature };
    
    // Assign to player
    creature.ownerId = player.id;
    creature.capturedAt = new Date();
    creature.id = `${player.id}_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;

    // Neural link bonuses based on bonding progress
    const bondingBonus = session.bondingProgress / 100;
    
    // Slight stat boost for well-bonded creatures
    if (bondingBonus > 0.5) {
      const statBoost = 1 + (bondingBonus * 0.1); // Up to 10% boost
      creature.stats.health = Math.floor(creature.stats.health * statBoost);
      creature.stats.maxHealth = creature.stats.health;
      creature.stats.attack = Math.floor(creature.stats.attack * statBoost);
      creature.stats.defense = Math.floor(creature.stats.defense * statBoost);
      creature.stats.speed = Math.floor(creature.stats.speed * statBoost);
      creature.stats.energy = Math.floor(creature.stats.energy * statBoost);
      creature.stats.maxEnergy = creature.stats.energy;
    }

    // Set initial nickname based on species
    creature.nickname = creature.name;

    console.log(`Neural link established between ${player.username} and ${creature.name}`);
    return creature;
  }

  /**
   * Get capture statistics for a player
   */
  async getCaptureStats(userId: string): Promise<{
    totalAttempts: number;
    successfulCaptures: number;
    successRate: number;
    energySpentCapturing: number;
    rareCreaturesCaptured: number;
  }> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        return {
          totalAttempts: 0,
          successfulCaptures: 0,
          successRate: 0,
          energySpentCapturing: 0,
          rareCreaturesCaptured: 0
        };
      }

      // TODO: Implement detailed capture statistics tracking
      // For now, return basic stats based on creature collection
      const rareCreatures = gameState.creatures.filter(c => 
        c.rarity === CreatureRarity.RARE || 
        c.rarity === CreatureRarity.EPIC || 
        c.rarity === CreatureRarity.LEGENDARY
      ).length;

      return {
        totalAttempts: gameState.creatures.length * 2, // Simplified estimate
        successfulCaptures: gameState.creatures.length,
        successRate: 0.6, // Simplified estimate
        energySpentCapturing: 0, // Would need to track this
        rareCreaturesCaptured: rareCreatures
      };

    } catch (error) {
      return {
        totalAttempts: 0,
        successfulCaptures: 0,
        successRate: 0,
        energySpentCapturing: 0,
        rareCreaturesCaptured: 0
      };
    }
  }

  /**
   * Clean up expired capture sessions
   */
  cleanupExpiredSessions(): void {
    const now = new Date();
    const sessionTimeout = 30 * 60 * 1000; // 30 minutes

    for (const [userId, session] of this.activeSessions.entries()) {
      const sessionAge = now.getTime() - session.startedAt.getTime();
      if (sessionAge > sessionTimeout) {
        session.isActive = false;
        this.activeSessions.delete(userId);
        console.log(`Cleaned up expired capture session for player ${userId}`);
      }
    }
  }
}