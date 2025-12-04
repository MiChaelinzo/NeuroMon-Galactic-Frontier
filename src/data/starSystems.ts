import { StarSystem, StarSystemType } from '../types/index.js';

export const STAR_SYSTEMS: Record<string, StarSystem> = {
  // Starting Systems
  'aurora-nebula': {
    id: 'aurora-nebula',
    name: 'Aurora Nebula',
    description: 'A colorful nebula perfect for new explorers, teeming with common energy creatures',
    type: StarSystemType.NEBULA,
    difficulty: 1,
    availableSpecies: ['voltaic-spark', 'crystal-mite'],
    resources: {
      quantumEnergy: 50,
      rareMaterials: ['energy-crystal', 'rare-minerals'],
      discoveryBonus: 10
    },
    unlockRequirements: {
      level: 1,
      prerequisiteSystems: []
    },
    explorationCost: 10,
    discoveredBy: [],
    isHidden: false,
    coordinates: { x: 0, y: 0, z: 0 }
  },

  'twin-suns': {
    id: 'twin-suns',
    name: 'Twin Suns Binary',
    description: 'A binary star system with intense energy fields and evolved creatures',
    type: StarSystemType.BINARY,
    difficulty: 3,
    availableSpecies: ['plasma-storm', 'crystal-mite', 'stellar-phoenix'],
    resources: {
      quantumEnergy: 100,
      rareMaterials: ['energy-crystal', 'solar-core', 'rare-minerals'],
      discoveryBonus: 25
    },
    unlockRequirements: {
      level: 10,
      prerequisiteSystems: ['aurora-nebula']
    },
    explorationCost: 25,
    discoveredBy: [],
    isHidden: false,
    coordinates: { x: 100, y: 50, z: 25 }
  },

  'neutron-lighthouse': {
    id: 'neutron-lighthouse',
    name: 'Neutron Lighthouse',
    description: 'A pulsar system with rapid energy pulses, home to quantum creatures',
    type: StarSystemType.PULSAR,
    difficulty: 4,
    availableSpecies: ['void-wisp', 'plasma-storm', 'stellar-phoenix'],
    resources: {
      quantumEnergy: 150,
      rareMaterials: ['quantum-essence', 'neutron-matter', 'energy-crystal'],
      discoveryBonus: 40
    },
    unlockRequirements: {
      level: 15,
      prerequisiteSystems: ['twin-suns']
    },
    explorationCost: 40,
    discoveredBy: [],
    isHidden: false,
    coordinates: { x: -75, y: 120, z: -30 }
  },

  'void-maw': {
    id: 'void-maw',
    name: 'The Void Maw',
    description: 'A dangerous black hole system where only the most powerful creatures survive',
    type: StarSystemType.BLACKHOLE,
    difficulty: 5,
    availableSpecies: ['void-wisp', 'stellar-phoenix'],
    resources: {
      quantumEnergy: 200,
      rareMaterials: ['void-crystal', 'quantum-core', 'dark-matter'],
      discoveryBonus: 100
    },
    unlockRequirements: {
      level: 25,
      prerequisiteSystems: ['neutron-lighthouse'],
      allianceRequired: true
    },
    explorationCost: 75,
    discoveredBy: [],
    isHidden: true,
    coordinates: { x: 200, y: -150, z: 100 }
  },

  // Hidden/Secret Systems
  'crystal-gardens': {
    id: 'crystal-gardens',
    name: 'Crystal Gardens',
    description: 'A hidden nebula filled with crystalline formations and rare matter creatures',
    type: StarSystemType.NEBULA,
    difficulty: 2,
    availableSpecies: ['crystal-mite', 'geo-guardian'],
    resources: {
      quantumEnergy: 75,
      rareMaterials: ['rare-minerals', 'crystal-core', 'prismatic-shard'],
      discoveryBonus: 50
    },
    unlockRequirements: {
      level: 8,
      prerequisiteSystems: ['aurora-nebula'],
      questCompleted: 'crystal-resonance'
    },
    explorationCost: 20,
    discoveredBy: [],
    isHidden: true,
    coordinates: { x: -50, y: -75, z: 40 }
  },

  'quantum-storm': {
    id: 'quantum-storm',
    name: 'Quantum Storm Sector',
    description: 'A chaotic region where reality bends and legendary creatures roam',
    type: StarSystemType.PULSAR,
    difficulty: 6,
    availableSpecies: ['reality-bender', 'quantum-tempest', 'void-wisp'],
    resources: {
      quantumEnergy: 300,
      rareMaterials: ['quantum-essence', 'reality-fragment', 'temporal-crystal'],
      discoveryBonus: 200
    },
    unlockRequirements: {
      level: 35,
      prerequisiteSystems: ['void-maw'],
      allianceRequired: true,
      questCompleted: 'quantum-mastery'
    },
    explorationCost: 100,
    discoveredBy: [],
    isHidden: true,
    coordinates: { x: 500, y: 300, z: -200 }
  }
};

export const SYSTEM_TEMPLATES = {
  [StarSystemType.NEBULA]: {
    baseQuantumEnergy: 50,
    baseDifficulty: 1,
    commonMaterials: ['energy-crystal', 'rare-minerals'],
    creatureTypes: ['energy', 'matter'],
    explorationCostMultiplier: 1.0
  },
  [StarSystemType.BINARY]: {
    baseQuantumEnergy: 100,
    baseDifficulty: 3,
    commonMaterials: ['energy-crystal', 'solar-core', 'rare-minerals'],
    creatureTypes: ['energy', 'hybrid'],
    explorationCostMultiplier: 1.5
  },
  [StarSystemType.PULSAR]: {
    baseQuantumEnergy: 150,
    baseDifficulty: 4,
    commonMaterials: ['quantum-essence', 'neutron-matter', 'energy-crystal'],
    creatureTypes: ['quantum', 'energy'],
    explorationCostMultiplier: 2.0
  },
  [StarSystemType.BLACKHOLE]: {
    baseQuantumEnergy: 200,
    baseDifficulty: 5,
    commonMaterials: ['void-crystal', 'quantum-core', 'dark-matter'],
    creatureTypes: ['quantum', 'hybrid'],
    explorationCostMultiplier: 3.0
  }
};