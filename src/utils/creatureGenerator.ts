import { Creature, CreatureStats, CreatureType, CreatureRarity } from '../types/index.js';
import { CREATURE_SPECIES, CreatureSpecies } from '../data/creatureSpecies.js';

export class CreatureGenerator {
  private static generateId(): string {
    return `creature_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  private static calculateStatVariation(baseStat: number, level: number = 1): number {
    // Add level scaling and random variation (-10% to +10%)
    const levelBonus = Math.floor(baseStat * (level - 1) * 0.1);
    const variation = Math.random() * 0.2 - 0.1; // -10% to +10%
    return Math.max(1, Math.floor(baseStat + levelBonus + (baseStat * variation)));
  }

  private static generateStats(species: CreatureSpecies, level: number = 1, isShiny: boolean = false): CreatureStats {
    const shinyBonus = isShiny ? 1.2 : 1.0;
    
    const health = this.calculateStatVariation(species.baseStats.health * shinyBonus, level);
    const attack = this.calculateStatVariation(species.baseStats.attack * shinyBonus, level);
    const defense = this.calculateStatVariation(species.baseStats.defense * shinyBonus, level);
    const speed = this.calculateStatVariation(species.baseStats.speed * shinyBonus, level);
    const energy = this.calculateStatVariation(species.baseStats.energy * shinyBonus, level);

    return {
      health,
      maxHealth: health,
      attack,
      defense,
      speed,
      energy,
      maxEnergy: energy
    };
  }

  private static calculateExperienceToNext(level: number): number {
    return Math.floor(100 * Math.pow(1.5, level - 1));
  }

  private static isShiny(species: CreatureSpecies): boolean {
    return Math.random() < species.shinyChance;
  }

  public static generateCreature(
    speciesId: string, 
    ownerId: string, 
    level: number = 1,
    forceShiny: boolean = false
  ): Creature | null {
    const species = CREATURE_SPECIES[speciesId];
    if (!species) {
      console.error(`Species ${speciesId} not found`);
      return null;
    }

    const isShiny = forceShiny || this.isShiny(species);
    const stats = this.generateStats(species, level, isShiny);
    const experience = level > 1 ? this.calculateExperienceToNext(level - 1) : 0;

    const evolutionData = species.evolutionTree.find(evo => evo.stage === 1);
    const evolutionRequirements = evolutionData ? {
      level: evolutionData.requirements.level,
      experience: this.calculateExperienceToNext(evolutionData.requirements.level - 1),
      materials: evolutionData.requirements.materials
    } : undefined;

    return {
      id: this.generateId(),
      speciesId: species.id,
      name: species.name,
      level,
      experience,
      experienceToNext: this.calculateExperienceToNext(level),
      stats,
      abilities: [...species.abilities],
      evolutionStage: 1,
      evolutionRequirements,
      type: species.type,
      rarity: species.rarity,
      capturedAt: new Date(),
      ownerId,
      isShiny,
      nickname: undefined
    };
  }

  public static generateRandomCreature(
    ownerId: string, 
    systemType?: string, 
    rarityBonus: number = 0
  ): Creature | null {
    // Filter species by habitat if system type is provided
    const availableSpecies = Object.values(CREATURE_SPECIES).filter(species => {
      if (!systemType) return true;
      return species.habitat.includes(systemType);
    });

    if (availableSpecies.length === 0) {
      return null;
    }

    // Calculate rarity weights with bonus
    const rarityWeights = {
      [CreatureRarity.COMMON]: 50 - rarityBonus,
      [CreatureRarity.UNCOMMON]: 30,
      [CreatureRarity.RARE]: 15 + rarityBonus * 0.5,
      [CreatureRarity.EPIC]: 4 + rarityBonus * 0.3,
      [CreatureRarity.LEGENDARY]: 1 + rarityBonus * 0.2
    };

    // Select species based on rarity weights
    const totalWeight = Object.values(rarityWeights).reduce((sum, weight) => sum + Math.max(0, weight), 0);
    let random = Math.random() * totalWeight;

    for (const species of availableSpecies) {
      const weight = Math.max(0, rarityWeights[species.rarity]);
      if (random <= weight) {
        const level = Math.max(1, Math.floor(Math.random() * 5) + 1); // Level 1-5 for wild creatures
        return this.generateCreature(species.id, ownerId, level);
      }
      random -= weight;
    }

    // Fallback to first available species
    return this.generateCreature(availableSpecies[0].id, ownerId);
  }

  public static getSpeciesByHabitat(habitat: string): CreatureSpecies[] {
    return Object.values(CREATURE_SPECIES).filter(species => 
      species.habitat.includes(habitat)
    );
  }

  public static getSpeciesByRarity(rarity: CreatureRarity): CreatureSpecies[] {
    return Object.values(CREATURE_SPECIES).filter(species => 
      species.rarity === rarity
    );
  }

  public static getSpeciesByType(type: CreatureType): CreatureSpecies[] {
    return Object.values(CREATURE_SPECIES).filter(species => 
      species.type === type
    );
  }

  public static getAllSpecies(): CreatureSpecies[] {
    return Object.values(CREATURE_SPECIES);
  }

  public static getSpecies(speciesId: string): CreatureSpecies | undefined {
    return CREATURE_SPECIES[speciesId];
  }
}