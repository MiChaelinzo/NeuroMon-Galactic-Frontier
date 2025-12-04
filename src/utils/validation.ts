import { 
  ValidationResult, 
  PlayerValidation, 
  CreatureValidation, 
  StarSystemValidation,
  CreatureStats,
  Creature,
  StarSystemUnlockRequirements
} from '../types/index.js';

export class GameValidation implements PlayerValidation, CreatureValidation, StarSystemValidation {
  // Player Validation
  validateUsername(username: string): ValidationResult {
    const errors: string[] = [];
    
    if (!username || username.trim().length === 0) {
      errors.push('Username cannot be empty');
    }
    
    if (username.length < 3) {
      errors.push('Username must be at least 3 characters long');
    }
    
    if (username.length > 20) {
      errors.push('Username cannot exceed 20 characters');
    }
    
    if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
      errors.push('Username can only contain letters, numbers, underscores, and hyphens');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  validateLevel(level: number): ValidationResult {
    const errors: string[] = [];
    
    if (!Number.isInteger(level)) {
      errors.push('Level must be a whole number');
    }
    
    if (level < 1) {
      errors.push('Level must be at least 1');
    }
    
    if (level > 100) {
      errors.push('Level cannot exceed 100');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  validateQuantumEnergy(energy: number): ValidationResult {
    const errors: string[] = [];
    
    if (!Number.isInteger(energy)) {
      errors.push('Quantum energy must be a whole number');
    }
    
    if (energy < 0) {
      errors.push('Quantum energy cannot be negative');
    }
    
    if (energy > 999999) {
      errors.push('Quantum energy cannot exceed 999,999');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // Creature Validation
  validateStats(stats: CreatureStats): ValidationResult {
    const errors: string[] = [];
    
    const statNames = ['health', 'maxHealth', 'attack', 'defense', 'speed', 'energy', 'maxEnergy'];
    
    for (const statName of statNames) {
      const value = stats[statName as keyof CreatureStats];
      
      if (!Number.isInteger(value)) {
        errors.push(`${statName} must be a whole number`);
      }
      
      if (value < 1) {
        errors.push(`${statName} must be at least 1`);
      }
      
      if (value > 9999) {
        errors.push(`${statName} cannot exceed 9,999`);
      }
    }
    
    // Validate current stats don't exceed max stats
    if (stats.health > stats.maxHealth) {
      errors.push('Current health cannot exceed maximum health');
    }
    
    if (stats.energy > stats.maxEnergy) {
      errors.push('Current energy cannot exceed maximum energy');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  validateCreatureLevel(level: number, experience: number): ValidationResult {
    const errors: string[] = [];
    
    // Validate level
    const levelValidation = this.validateLevel(level);
    if (!levelValidation.isValid) {
      errors.push(...levelValidation.errors);
    }
    
    // Validate experience
    if (!Number.isInteger(experience)) {
      errors.push('Experience must be a whole number');
    }
    
    if (experience < 0) {
      errors.push('Experience cannot be negative');
    }
    
    // Calculate expected minimum experience for level
    const expectedMinExp = level > 1 ? this.calculateMinExperienceForLevel(level) : 0;
    if (experience < expectedMinExp) {
      errors.push(`Experience ${experience} is too low for level ${level}`);
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  validateEvolution(creature: Creature): ValidationResult {
    const errors: string[] = [];
    
    if (!creature.evolutionRequirements) {
      errors.push('Creature has no evolution requirements defined');
      return { isValid: false, errors };
    }
    
    // Check level requirement
    if (creature.level < creature.evolutionRequirements.level) {
      errors.push(`Creature level ${creature.level} is below required level ${creature.evolutionRequirements.level}`);
    }
    
    // Check experience requirement
    if (creature.experience < creature.evolutionRequirements.experience) {
      errors.push(`Creature experience ${creature.experience} is below required experience ${creature.evolutionRequirements.experience}`);
    }
    
    // Note: Material requirements would need to be checked against player inventory
    // This validation only checks the creature's readiness, not material availability
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // Star System Validation
  validateDifficulty(difficulty: number): ValidationResult {
    const errors: string[] = [];
    
    if (!Number.isInteger(difficulty)) {
      errors.push('Difficulty must be a whole number');
    }
    
    if (difficulty < 1) {
      errors.push('Difficulty must be at least 1');
    }
    
    if (difficulty > 10) {
      errors.push('Difficulty cannot exceed 10');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  validateCoordinates(coordinates: { x: number; y: number; z: number }): ValidationResult {
    const errors: string[] = [];
    
    const { x, y, z } = coordinates;
    
    if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) {
      errors.push('Coordinates must be whole numbers');
    }
    
    if (x < -1000 || x > 1000) {
      errors.push('X coordinate must be between -1000 and 1000');
    }
    
    if (y < -1000 || y > 1000) {
      errors.push('Y coordinate must be between -1000 and 1000');
    }
    
    if (z < -500 || z > 500) {
      errors.push('Z coordinate must be between -500 and 500');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  validateUnlockRequirements(requirements: StarSystemUnlockRequirements): ValidationResult {
    const errors: string[] = [];
    
    // Validate level requirement
    const levelValidation = this.validateLevel(requirements.level);
    if (!levelValidation.isValid) {
      errors.push(...levelValidation.errors.map(err => `Level requirement: ${err}`));
    }
    
    // Validate prerequisite systems array
    if (!Array.isArray(requirements.prerequisiteSystems)) {
      errors.push('Prerequisite systems must be an array');
    } else {
      requirements.prerequisiteSystems.forEach((systemId, index) => {
        if (typeof systemId !== 'string' || systemId.trim().length === 0) {
          errors.push(`Prerequisite system at index ${index} must be a non-empty string`);
        }
      });
    }
    
    // Validate optional fields
    if (requirements.allianceRequired !== undefined && typeof requirements.allianceRequired !== 'boolean') {
      errors.push('Alliance required must be a boolean value');
    }
    
    if (requirements.questCompleted !== undefined) {
      if (typeof requirements.questCompleted !== 'string' || requirements.questCompleted.trim().length === 0) {
        errors.push('Quest completed must be a non-empty string');
      }
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // Helper method for experience calculation
  private calculateMinExperienceForLevel(level: number): number {
    let totalExp = 0;
    for (let i = 1; i < level; i++) {
      totalExp += Math.floor(100 * Math.pow(1.5, i - 1));
    }
    return totalExp;
  }
}

// Export singleton instance
export const gameValidation = new GameValidation();

// Export individual validation functions for convenience
export const validateUsername = (username: string) => gameValidation.validateUsername(username);
export const validateLevel = (level: number) => gameValidation.validateLevel(level);
export const validateQuantumEnergy = (energy: number) => gameValidation.validateQuantumEnergy(energy);
export const validateStats = (stats: CreatureStats) => gameValidation.validateStats(stats);
export const validateCreatureLevel = (level: number, experience: number) => gameValidation.validateCreatureLevel(level, experience);
export const validateEvolution = (creature: Creature) => gameValidation.validateEvolution(creature);
export const validateDifficulty = (difficulty: number) => gameValidation.validateDifficulty(difficulty);
export const validateCoordinates = (coordinates: { x: number; y: number; z: number }) => gameValidation.validateCoordinates(coordinates);
export const validateUnlockRequirements = (requirements: StarSystemUnlockRequirements) => gameValidation.validateUnlockRequirements(requirements);