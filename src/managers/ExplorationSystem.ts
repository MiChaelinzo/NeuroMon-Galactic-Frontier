import { Context } from '@devvit/public-api';
import { 
  StarSystem, 
  Player, 
  Creature, 
  GameSession, 
  StarSystemType,
  CreatureRarity,
  GameState 
} from '../types/index.js';
import { StorageManager } from '../utils/storage.js';
import { StarSystemGenerator } from '../utils/starSystemGenerator.js';
import { CreatureGenerator } from '../utils/creatureGenerator.js';
import { PlayerManager } from './PlayerManager.js';
import { CreatureManager } from './CreatureManager.js';
import { CaptureSystem } from './CaptureSystem.js';
import { ErrorHandler } from '../utils/errorHandler.js';

export interface ExplorationResult {
  success: boolean;
  systemId: string;
  energyConsumed: number;
  encounter?: EncounterResult;
  discoveryBonus?: number;
  message: string;
}

export interface EncounterResult {
  type: 'creature' | 'resource' | 'empty' | 'special';
  creature?: Creature;
  resources?: {
    quantumEnergy: number;
    materials: Record<string, number>;
  };
  specialEvent?: string;
  message: string;
}

export interface CaptureAttempt {
  success: boolean;
  creature?: Creature;
  captureRate: number;
  energyUsed: number;
  attemptsRemaining: number;
  message: string;
}

export interface SystemNavigationInfo {
  availableSystems: StarSystem[];
  currentSystem?: StarSystem;
  nearbyHiddenSystems: StarSystem[];
  unlockableSystemsCount: number;
}

export class ExplorationSystem {
  private context: Context;
  private storageManager: StorageManager;
  private playerManager: PlayerManager;
  private creatureManager: CreatureManager;
  private captureSystem: CaptureSystem;

  constructor(context: Context) {
    this.context = context;
    this.storageManager = new StorageManager(context);
    this.playerManager = new PlayerManager(context);
    this.creatureManager = new CreatureManager(context);
    this.captureSystem = new CaptureSystem(context);
  }

  /**
   * Get available star systems for exploration based on player progress
   */
  async getAvailableSystems(userId: string): Promise<SystemNavigationInfo> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      const player = gameState.player;
      const availableSystems = StarSystemGenerator.getUnlockedSystems(
        player.level, 
        player.discoveredSystems
      );

      // Get current system if player is in one
      const currentSystem = gameState.currentSystem 
        ? StarSystemGenerator.getSystem(gameState.currentSystem)
        : undefined;

      // Find nearby hidden systems that might be discoverable
      const nearbyHiddenSystems = this.findNearbyHiddenSystems(
        currentSystem, 
        player.level,
        player.discoveredSystems
      );

      // Count systems that could be unlocked with level progression
      const allSystems = StarSystemGenerator.getAllPredefinedSystems();
      const unlockableSystemsCount = allSystems.filter(system => 
        system.unlockRequirements.level <= player.level + 5 &&
        !player.discoveredSystems.includes(system.id) &&
        !availableSystems.some(available => available.id === system.id)
      ).length;

      return {
        availableSystems,
        currentSystem,
        nearbyHiddenSystems,
        unlockableSystemsCount
      };
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      throw error; // Throw original error to preserve specific error messages
    }
  }

  /**
   * Navigate to a star system and consume quantum energy
   */
  async exploreSystem(userId: string, systemId: string): Promise<ExplorationResult> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      const system = StarSystemGenerator.getSystem(systemId);
      if (!system) {
        throw new Error('Star system not found');
      }

      // Check if system is unlocked
      const canAccess = await this.canAccessSystem(gameState.player, system);
      if (!canAccess.allowed) {
        throw new Error(canAccess.reason || 'Cannot access this system');
      }

      // Check quantum energy cost
      const energyCost = system.explorationCost;
      if (gameState.player.quantumEnergy < energyCost) {
        throw new Error(`Insufficient quantum energy. Need ${energyCost}, have ${gameState.player.quantumEnergy}`);
      }

      // Consume energy
      await this.playerManager.updateQuantumEnergy(userId, -energyCost, `Exploration of ${system.name}`);

      // Update current system
      gameState.currentSystem = systemId;
      gameState.currentState = GameState.EXPLORING;

      // Add to discovered systems if first time
      let discoveryBonus = 0;
      if (!gameState.player.discoveredSystems.includes(systemId)) {
        await this.playerManager.addDiscoveredSystem(userId, systemId);
        discoveryBonus = system.resources.discoveryBonus;
        
        // Mark system as discovered by this player
        if (!system.discoveredBy.includes(userId)) {
          system.discoveredBy.push(userId);
        }
      }

      // Generate encounter
      const encounter = await this.generateEncounter(system, gameState.player);

      // Save updated game state
      await this.storageManager.saveGameState(userId, gameState);

      const result: ExplorationResult = {
        success: true,
        systemId,
        energyConsumed: energyCost,
        encounter,
        discoveryBonus: discoveryBonus > 0 ? discoveryBonus : undefined,
        message: `Successfully explored ${system.name}${discoveryBonus > 0 ? ` and discovered it for the first time! (+${discoveryBonus} energy)` : ''}`
      };

      console.log(`Player ${userId} explored system ${systemId}, consumed ${energyCost} energy`);
      return result;

    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      
      return {
        success: false,
        systemId,
        energyConsumed: 0,
        message: ErrorHandler.getUserMessage(gameError)
      };
    }
  }

  /**
   * Generate random encounter in a star system
   */
  private async generateEncounter(system: StarSystem, player: Player): Promise<EncounterResult> {
    const encounterRoll = Math.random();
    
    // Encounter probabilities based on system difficulty
    const creatureChance = 0.6 + (system.difficulty * 0.05); // 60-85% chance
    const resourceChance = 0.25;
    const specialChance = 0.05;

    if (encounterRoll < creatureChance) {
      return await this.generateCreatureEncounter(system, player);
    } else if (encounterRoll < creatureChance + resourceChance) {
      return this.generateResourceEncounter(system);
    } else if (encounterRoll < creatureChance + resourceChance + specialChance) {
      return this.generateSpecialEncounter(system);
    } else {
      return {
        type: 'empty',
        message: 'You scan the area but find nothing of interest. The cosmic winds whisper of secrets yet to be discovered.'
      };
    }
  }

  /**
   * Generate creature encounter
   */
  private async generateCreatureEncounter(system: StarSystem, player: Player): Promise<EncounterResult> {
    if (system.availableSpecies.length === 0) {
      return {
        type: 'empty',
        message: 'This system appears to be devoid of life forms.'
      };
    }

    // Select random species from available ones
    const speciesId = system.availableSpecies[Math.floor(Math.random() * system.availableSpecies.length)];
    
    // Generate creature with level based on system difficulty and player level
    const creatureLevel = Math.max(1, Math.min(
      player.level + system.difficulty - 2,
      player.level + 3
    ));

    const creature = CreatureGenerator.generateCreature(speciesId, 'wild', creatureLevel);
    
    if (!creature) {
      return {
        type: 'empty',
        message: 'You detect life signs but the creature vanishes before you can make contact.'
      };
    }

    return {
      type: 'creature',
      creature,
      message: `A wild ${creature.name} appears! This ${creature.rarity} ${creature.type}-type creature looks ${this.getCreatureDescription(creature)}.`
    };
  }

  /**
   * Generate resource encounter
   */
  private generateResourceEncounter(system: StarSystem): EncounterResult {
    const baseEnergy = system.resources.quantumEnergy * 0.1; // 10% of system's base energy
    const energyGain = Math.floor(baseEnergy + (Math.random() * baseEnergy));
    
    const materials: Record<string, number> = {};
    
    // Chance to find rare materials
    system.resources.rareMaterials.forEach(material => {
      if (Math.random() < 0.3) { // 30% chance per material
        materials[material] = Math.floor(Math.random() * 3) + 1;
      }
    });

    return {
      type: 'resource',
      resources: {
        quantumEnergy: energyGain,
        materials
      },
      message: `You discover a quantum energy deposit! Gained ${energyGain} energy${Object.keys(materials).length > 0 ? ' and some rare materials' : ''}.`
    };
  }

  /**
   * Generate special encounter
   */
  private generateSpecialEncounter(system: StarSystem): EncounterResult {
    const specialEvents = [
      'ancient-artifact',
      'quantum-anomaly',
      'stellar-phenomenon',
      'alien-ruins',
      'energy-storm'
    ];

    const event = specialEvents[Math.floor(Math.random() * specialEvents.length)];
    
    const messages = {
      'ancient-artifact': 'You discover ancient alien technology! Its purpose remains a mystery.',
      'quantum-anomaly': 'A quantum anomaly warps space around you, revealing glimpses of other dimensions.',
      'stellar-phenomenon': 'You witness a rare stellar phenomenon that fills you with cosmic wonder.',
      'alien-ruins': 'Crumbling alien ruins hint at a civilization lost to time.',
      'energy-storm': 'An energy storm passes through the system, charging the very fabric of space.'
    };

    return {
      type: 'special',
      specialEvent: event,
      message: messages[event] || 'Something extraordinary happens in the depths of space.'
    };
  }

  /**
   * Initiate capture session for encountered creature
   */
  async initiateCaptureFromEncounter(
    userId: string, 
    creature: Creature,
    systemId: string
  ): Promise<{ success: boolean; sessionId?: string; message: string }> {
    try {
      const session = await this.captureSystem.initiateCaptureSession(userId, creature, systemId);
      
      return {
        success: true,
        sessionId: session.creatureId,
        message: `Capture session initiated for ${creature.name}. Use neural link attempts to establish connection.`
      };

    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      
      return {
        success: false,
        message: ErrorHandler.getUserMessage(gameError)
      };
    }
  }

  /**
   * Quick capture attempt (legacy method for simple captures)
   */
  async attemptQuickCapture(
    userId: string, 
    creature: Creature
  ): Promise<CaptureAttempt> {
    try {
      // Use the capture system for a single attempt
      const session = await this.captureSystem.initiateCaptureSession(userId, creature, 'unknown');
      const result = await this.captureSystem.attemptNeuralLink(userId, false);
      
      return {
        success: result.success,
        creature: result.creature,
        captureRate: result.linkStrength,
        energyUsed: result.energyUsed,
        attemptsRemaining: result.maxAttempts - result.attemptsUsed,
        message: result.message
      };

    } catch (error) {
      const gameError = ErrorHandler.handleError(error, userId);
      ErrorHandler.logError(gameError);
      
      return {
        success: false,
        captureRate: 0,
        energyUsed: 0,
        attemptsRemaining: 0,
        message: ErrorHandler.getUserMessage(gameError)
      };
    }
  }



  /**
   * Check if player can access a star system
   */
  private async canAccessSystem(
    player: Player, 
    system: StarSystem
  ): Promise<{ allowed: boolean; reason?: string }> {
    // Check level requirement
    if (player.level < system.unlockRequirements.level) {
      return {
        allowed: false,
        reason: `Requires level ${system.unlockRequirements.level} (you are level ${player.level})`
      };
    }

    // Check prerequisite systems
    const missingPrerequisites = system.unlockRequirements.prerequisiteSystems.filter(
      prereq => !player.discoveredSystems.includes(prereq)
    );

    if (missingPrerequisites.length > 0) {
      return {
        allowed: false,
        reason: `Must first discover: ${missingPrerequisites.join(', ')}`
      };
    }

    // Check alliance requirement
    if (system.unlockRequirements.allianceRequired && !player.allianceId) {
      return {
        allowed: false,
        reason: 'Requires alliance membership'
      };
    }

    // Check quest completion (if implemented)
    if (system.unlockRequirements.questCompleted) {
      // TODO: Implement quest system check
      // For now, assume quest is completed
    }

    return { allowed: true };
  }

  /**
   * Find nearby hidden systems that might be discoverable
   */
  private findNearbyHiddenSystems(
    currentSystem: StarSystem | undefined,
    playerLevel: number,
    discoveredSystems: string[]
  ): StarSystem[] {
    if (!currentSystem) {
      return [];
    }

    const allSystems = StarSystemGenerator.getAllPredefinedSystems();
    const hiddenSystems = allSystems.filter(system => 
      system.isHidden && 
      !discoveredSystems.includes(system.id) &&
      system.unlockRequirements.level <= playerLevel + 2
    );

    // Find systems within reasonable distance
    return hiddenSystems.filter(system => {
      const distance = Math.sqrt(
        Math.pow(system.coordinates.x - currentSystem.coordinates.x, 2) +
        Math.pow(system.coordinates.y - currentSystem.coordinates.y, 2) +
        Math.pow(system.coordinates.z - currentSystem.coordinates.z, 2)
      );
      return distance <= 200; // Within 200 units
    });
  }

  /**
   * Get creature description for encounters
   */
  private getCreatureDescription(creature: Creature): string {
    const descriptions = {
      [CreatureRarity.COMMON]: 'curious and approachable',
      [CreatureRarity.UNCOMMON]: 'alert and cautious',
      [CreatureRarity.RARE]: 'majestic and powerful',
      [CreatureRarity.EPIC]: 'awe-inspiring and formidable',
      [CreatureRarity.LEGENDARY]: 'otherworldly and magnificent'
    };

    let desc = descriptions[creature.rarity];
    
    if (creature.isShiny) {
      desc = `shimmering with unusual energy and ${desc}`;
    }

    return desc;
  }

  /**
   * Get exploration statistics for a player
   */
  async getExplorationStats(userId: string): Promise<{
    systemsDiscovered: number;
    totalExplorations: number;
    creaturesEncountered: number;
    energySpentExploring: number;
  }> {
    try {
      const gameState = await this.storageManager.loadGameState(userId);
      if (!gameState) {
        return {
          systemsDiscovered: 0,
          totalExplorations: 0,
          creaturesEncountered: 0,
          energySpentExploring: 0
        };
      }

      // TODO: Implement detailed statistics tracking
      // For now, return basic stats
      return {
        systemsDiscovered: gameState.player.discoveredSystems.length,
        totalExplorations: gameState.player.discoveredSystems.length, // Simplified
        creaturesEncountered: gameState.creatures.length, // Simplified
        energySpentExploring: 0 // Would need to track this
      };
    } catch (error) {
      return {
        systemsDiscovered: 0,
        totalExplorations: 0,
        creaturesEncountered: 0,
        energySpentExploring: 0
      };
    }
  }
}