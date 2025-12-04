import { CreatureType, CreatureRarity, CreatureAbility } from '../types/index.js';

export interface CreatureSpecies {
  id: string;
  name: string;
  description: string;
  type: CreatureType;
  rarity: CreatureRarity;
  baseStats: {
    health: number;
    attack: number;
    defense: number;
    speed: number;
    energy: number;
  };
  abilities: CreatureAbility[];
  evolutionTree: {
    stage: number;
    evolvesTo?: string;
    requirements: {
      level: number;
      materials: Record<string, number>;
    };
  }[];
  habitat: string[];
  shinyChance: number;
}

export const CREATURE_SPECIES: Record<string, CreatureSpecies> = {
  // Energy Type Creatures
  'voltaic-spark': {
    id: 'voltaic-spark',
    name: 'Voltaic Spark',
    description: 'A small energy creature that crackles with electrical potential',
    type: CreatureType.ENERGY,
    rarity: CreatureRarity.COMMON,
    baseStats: {
      health: 45,
      attack: 35,
      defense: 25,
      speed: 55,
      energy: 60
    },
    abilities: [
      {
        id: 'spark-bolt',
        name: 'Spark Bolt',
        description: 'Fires a quick electrical bolt',
        energyCost: 15,
        damage: 25,
        cooldown: 0
      }
    ],
    evolutionTree: [
      {
        stage: 1,
        evolvesTo: 'plasma-storm',
        requirements: {
          level: 15,
          materials: { 'energy-crystal': 3 }
        }
      }
    ],
    habitat: ['nebula', 'pulsar'],
    shinyChance: 0.01
  },

  'plasma-storm': {
    id: 'plasma-storm',
    name: 'Plasma Storm',
    description: 'An evolved energy creature with devastating electrical attacks',
    type: CreatureType.ENERGY,
    rarity: CreatureRarity.UNCOMMON,
    baseStats: {
      health: 70,
      attack: 65,
      defense: 45,
      speed: 75,
      energy: 90
    },
    abilities: [
      {
        id: 'lightning-strike',
        name: 'Lightning Strike',
        description: 'Powerful electrical attack with chance to stun',
        energyCost: 25,
        damage: 45,
        statusEffect: 'stunned',
        cooldown: 1
      },
      {
        id: 'energy-drain',
        name: 'Energy Drain',
        description: 'Drains energy from opponent',
        energyCost: 20,
        damage: 15,
        cooldown: 2
      }
    ],
    evolutionTree: [
      {
        stage: 2,
        evolvesTo: 'quantum-tempest',
        requirements: {
          level: 35,
          materials: { 'quantum-core': 1, 'energy-crystal': 10 }
        }
      }
    ],
    habitat: ['pulsar', 'binary'],
    shinyChance: 0.005
  },

  // Matter Type Creatures
  'crystal-mite': {
    id: 'crystal-mite',
    name: 'Crystal Mite',
    description: 'A small crystalline creature with defensive capabilities',
    type: CreatureType.MATTER,
    rarity: CreatureRarity.COMMON,
    baseStats: {
      health: 60,
      attack: 25,
      defense: 45,
      speed: 30,
      energy: 40
    },
    abilities: [
      {
        id: 'crystal-shard',
        name: 'Crystal Shard',
        description: 'Launches sharp crystal fragments',
        energyCost: 12,
        damage: 20,
        cooldown: 0
      }
    ],
    evolutionTree: [
      {
        stage: 1,
        evolvesTo: 'geo-guardian',
        requirements: {
          level: 12,
          materials: { 'rare-minerals': 5 }
        }
      }
    ],
    habitat: ['nebula', 'binary'],
    shinyChance: 0.01
  },

  // Quantum Type Creatures
  'void-wisp': {
    id: 'void-wisp',
    name: 'Void Wisp',
    description: 'A mysterious quantum entity that phases between dimensions',
    type: CreatureType.QUANTUM,
    rarity: CreatureRarity.RARE,
    baseStats: {
      health: 50,
      attack: 40,
      defense: 30,
      speed: 80,
      energy: 70
    },
    abilities: [
      {
        id: 'phase-shift',
        name: 'Phase Shift',
        description: 'Becomes intangible, avoiding next attack',
        energyCost: 30,
        cooldown: 3
      },
      {
        id: 'quantum-pulse',
        name: 'Quantum Pulse',
        description: 'Unpredictable damage that ignores defense',
        energyCost: 25,
        damage: 35,
        cooldown: 1
      }
    ],
    evolutionTree: [
      {
        stage: 1,
        evolvesTo: 'reality-bender',
        requirements: {
          level: 25,
          materials: { 'quantum-essence': 8, 'void-crystal': 2 }
        }
      }
    ],
    habitat: ['blackhole', 'pulsar'],
    shinyChance: 0.003
  },

  // Legendary Creatures
  'stellar-phoenix': {
    id: 'stellar-phoenix',
    name: 'Stellar Phoenix',
    description: 'A legendary creature born from the heart of dying stars',
    type: CreatureType.HYBRID,
    rarity: CreatureRarity.LEGENDARY,
    baseStats: {
      health: 120,
      attack: 95,
      defense: 80,
      speed: 90,
      energy: 100
    },
    abilities: [
      {
        id: 'solar-flare',
        name: 'Solar Flare',
        description: 'Devastating fire attack that hits all enemies',
        energyCost: 50,
        damage: 70,
        cooldown: 4
      },
      {
        id: 'rebirth',
        name: 'Rebirth',
        description: 'Revives with 50% health when defeated',
        energyCost: 80,
        healAmount: 60,
        cooldown: 10
      }
    ],
    evolutionTree: [
      {
        stage: 1,
        requirements: {
          level: 50,
          materials: {} // No evolution available
        }
      }
    ],
    habitat: ['pulsar', 'binary'],
    shinyChance: 0.001
  }
};