import { StarSystem, StarSystemType, StarSystemResources, StarSystemUnlockRequirements } from '../types/index.js';
import { STAR_SYSTEMS, SYSTEM_TEMPLATES } from '../data/starSystems.js';
import { CreatureGenerator } from './creatureGenerator.js';

export class StarSystemGenerator {
  private static generateId(): string {
    return `system_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  private static generateCoordinates(existingSystems: StarSystem[]): { x: number; y: number; z: number } {
    let attempts = 0;
    const maxAttempts = 100;
    
    while (attempts < maxAttempts) {
      const coordinates = {
        x: Math.floor(Math.random() * 1000) - 500, // -500 to 500
        y: Math.floor(Math.random() * 1000) - 500,
        z: Math.floor(Math.random() * 400) - 200   // -200 to 200
      };

      // Check minimum distance from existing systems
      const minDistance = 50;
      const tooClose = existingSystems.some(system => {
        const distance = Math.sqrt(
          Math.pow(coordinates.x - system.coordinates.x, 2) +
          Math.pow(coordinates.y - system.coordinates.y, 2) +
          Math.pow(coordinates.z - system.coordinates.z, 2)
        );
        return distance < minDistance;
      });

      if (!tooClose) {
        return coordinates;
      }
      attempts++;
    }

    // Fallback to random coordinates if can't find suitable spot
    return {
      x: Math.floor(Math.random() * 1000) - 500,
      y: Math.floor(Math.random() * 1000) - 500,
      z: Math.floor(Math.random() * 400) - 200
    };
  }

  private static generateSystemName(type: StarSystemType): string {
    const prefixes = {
      [StarSystemType.NEBULA]: ['Aurora', 'Crimson', 'Ethereal', 'Mystic', 'Stellar', 'Cosmic'],
      [StarSystemType.BINARY]: ['Twin', 'Dual', 'Binary', 'Double', 'Paired', 'Gemini'],
      [StarSystemType.PULSAR]: ['Neutron', 'Pulse', 'Beacon', 'Lighthouse', 'Strobe', 'Rhythm'],
      [StarSystemType.BLACKHOLE]: ['Void', 'Dark', 'Abyss', 'Shadow', 'Maw', 'Singularity']
    };

    const suffixes = {
      [StarSystemType.NEBULA]: ['Nebula', 'Cloud', 'Veil', 'Shroud', 'Mist', 'Haze'],
      [StarSystemType.BINARY]: ['Binary', 'Twins', 'Pair', 'Duo', 'System', 'Stars'],
      [StarSystemType.PULSAR]: ['Pulsar', 'Beacon', 'Lighthouse', 'Signal', 'Pulse', 'Beat'],
      [StarSystemType.BLACKHOLE]: ['Hole', 'Maw', 'Void', 'Abyss', 'Singularity', 'Gate']
    };

    const prefix = prefixes[type][Math.floor(Math.random() * prefixes[type].length)];
    const suffix = suffixes[type][Math.floor(Math.random() * suffixes[type].length)];
    
    return `${prefix} ${suffix}`;
  }

  private static generateDescription(type: StarSystemType, difficulty: number): string {
    const descriptions = {
      [StarSystemType.NEBULA]: [
        'A swirling cloud of cosmic dust and energy',
        'Colorful gas formations dance in stellar winds',
        'Ancient stellar nursery where new stars are born',
        'Ethereal mists hide mysterious creatures'
      ],
      [StarSystemType.BINARY]: [
        'Two stars locked in an eternal cosmic dance',
        'Binary system with intense gravitational forces',
        'Twin suns create unique energy patterns',
        'Dual stellar cores generate powerful radiation'
      ],
      [StarSystemType.PULSAR]: [
        'Rapidly spinning neutron star emits regular pulses',
        'Lighthouse of the cosmos guides travelers',
        'Intense magnetic fields warp space-time',
        'Rhythmic energy beams sweep across space'
      ],
      [StarSystemType.BLACKHOLE]: [
        'Gravitational anomaly where light cannot escape',
        'Event horizon marks the point of no return',
        'Spacetime curvature creates impossible physics',
        'Dark void that consumes everything nearby'
      ]
    };

    const baseDesc = descriptions[type][Math.floor(Math.random() * descriptions[type].length)];
    
    if (difficulty >= 4) {
      return `${baseDesc}. Extremely dangerous - only experienced explorers should venture here.`;
    } else if (difficulty >= 3) {
      return `${baseDesc}. Moderate danger levels require caution.`;
    } else {
      return `${baseDesc}. Relatively safe for exploration.`;
    }
  }

  private static generateResources(type: StarSystemType, difficulty: number): StarSystemResources {
    const template = SYSTEM_TEMPLATES[type];
    const difficultyMultiplier = 1 + (difficulty - 1) * 0.5;
    
    return {
      quantumEnergy: Math.floor(template.baseQuantumEnergy * difficultyMultiplier),
      rareMaterials: [...template.commonMaterials],
      discoveryBonus: Math.floor(10 * difficultyMultiplier * difficultyMultiplier)
    };
  }

  private static generateUnlockRequirements(
    difficulty: number, 
    existingSystems: StarSystem[]
  ): StarSystemUnlockRequirements {
    const requirements: StarSystemUnlockRequirements = {
      level: Math.max(1, (difficulty - 1) * 5),
      prerequisiteSystems: []
    };

    // Add prerequisite systems based on difficulty
    if (difficulty > 1) {
      const lowerDifficultySystems = existingSystems.filter(s => s.difficulty < difficulty);
      if (lowerDifficultySystems.length > 0) {
        const prerequisite = lowerDifficultySystems[Math.floor(Math.random() * lowerDifficultySystems.length)];
        requirements.prerequisiteSystems.push(prerequisite.id);
      }
    }

    // High difficulty systems may require alliance
    if (difficulty >= 5) {
      requirements.allianceRequired = Math.random() < 0.7;
    }

    return requirements;
  }

  private static generateAvailableSpecies(type: StarSystemType, difficulty: number): string[] {
    const creaturesByHabitat = CreatureGenerator.getSpeciesByHabitat(type);
    const availableSpecies: string[] = [];

    // Add species based on difficulty and rarity
    creaturesByHabitat.forEach(species => {
      const rarityDifficulty = {
        'common': 1,
        'uncommon': 2,
        'rare': 3,
        'epic': 4,
        'legendary': 5
      };

      if (rarityDifficulty[species.rarity] <= difficulty) {
        availableSpecies.push(species.id);
      }
    });

    return availableSpecies;
  }

  public static generateRandomSystem(
    type: StarSystemType,
    difficulty: number,
    existingSystems: StarSystem[] = [],
    isHidden: boolean = false
  ): StarSystem {
    const template = SYSTEM_TEMPLATES[type];
    
    return {
      id: this.generateId(),
      name: this.generateSystemName(type),
      description: this.generateDescription(type, difficulty),
      type,
      difficulty,
      availableSpecies: this.generateAvailableSpecies(type, difficulty),
      resources: this.generateResources(type, difficulty),
      unlockRequirements: this.generateUnlockRequirements(difficulty, existingSystems),
      explorationCost: Math.floor(template.baseQuantumEnergy * template.explorationCostMultiplier * 0.2),
      discoveredBy: [],
      isHidden,
      coordinates: this.generateCoordinates(existingSystems)
    };
  }

  public static generateSystemCluster(
    centerType: StarSystemType,
    clusterSize: number = 5,
    difficultyRange: [number, number] = [1, 3]
  ): StarSystem[] {
    const systems: StarSystem[] = [];
    const types = Object.values(StarSystemType);
    
    // Generate center system
    const centerDifficulty = Math.floor((difficultyRange[0] + difficultyRange[1]) / 2);
    const centerSystem = this.generateRandomSystem(centerType, centerDifficulty, systems);
    systems.push(centerSystem);

    // Generate surrounding systems
    for (let i = 1; i < clusterSize; i++) {
      const randomType = types[Math.floor(Math.random() * types.length)];
      const difficulty = Math.floor(Math.random() * (difficultyRange[1] - difficultyRange[0] + 1)) + difficultyRange[0];
      const isHidden = Math.random() < 0.2; // 20% chance of hidden system
      
      const system = this.generateRandomSystem(randomType, difficulty, systems, isHidden);
      
      // Position near center system
      const angle = (i / (clusterSize - 1)) * 2 * Math.PI;
      const distance = 50 + Math.random() * 100;
      system.coordinates = {
        x: centerSystem.coordinates.x + Math.cos(angle) * distance,
        y: centerSystem.coordinates.y + Math.sin(angle) * distance,
        z: centerSystem.coordinates.z + (Math.random() - 0.5) * 50
      };
      
      systems.push(system);
    }

    return systems;
  }

  public static getAllPredefinedSystems(): StarSystem[] {
    return Object.values(STAR_SYSTEMS);
  }

  public static getSystem(systemId: string): StarSystem | undefined {
    return STAR_SYSTEMS[systemId];
  }

  public static getSystemsByType(type: StarSystemType): StarSystem[] {
    return Object.values(STAR_SYSTEMS).filter(system => system.type === type);
  }

  public static getSystemsByDifficulty(difficulty: number): StarSystem[] {
    return Object.values(STAR_SYSTEMS).filter(system => system.difficulty === difficulty);
  }

  public static getUnlockedSystems(playerLevel: number, discoveredSystems: string[]): StarSystem[] {
    return Object.values(STAR_SYSTEMS).filter(system => {
      // Check level requirement
      if (system.unlockRequirements.level > playerLevel) {
        return false;
      }

      // Check prerequisite systems
      const hasPrerequisites = system.unlockRequirements.prerequisiteSystems.every(
        prereq => discoveredSystems.includes(prereq)
      );

      return hasPrerequisites && !system.isHidden;
    });
  }
}