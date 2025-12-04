// Core game types and interfaces

// Enums for game entities
export enum CreatureType {
  ENERGY = 'energy',
  MATTER = 'matter',
  QUANTUM = 'quantum',
  HYBRID = 'hybrid'
}

export enum CreatureRarity {
  COMMON = 'common',
  UNCOMMON = 'uncommon',
  RARE = 'rare',
  EPIC = 'epic',
  LEGENDARY = 'legendary'
}

export enum StarSystemType {
  NEBULA = 'nebula',
  BINARY = 'binary',
  PULSAR = 'pulsar',
  BLACKHOLE = 'blackhole'
}

export enum GameState {
  EXPLORING = 'exploring',
  IN_BATTLE = 'in_battle',
  MANAGING_CREATURES = 'managing_creatures',
  IN_ALLIANCE = 'in_alliance',
  EVOLVING = 'evolving'
}

export enum BattleState {
  WAITING = 'waiting',
  ACTIVE = 'active',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

export interface Player {
  id: string;
  username: string;
  level: number;
  quantumEnergy: number;
  discoveredSystems: string[];
  allianceId?: string;
  createdAt: Date;
  lastActive: Date;
  // Reddit integration fields
  redditKarma?: number;
  subredditId?: string;
  redditUserId?: string;
}

export interface CreatureStats {
  health: number;
  maxHealth: number;
  attack: number;
  defense: number;
  speed: number;
  energy: number;
  maxEnergy: number;
}

export interface CreatureAbility {
  id: string;
  name: string;
  description: string;
  energyCost: number;
  damage?: number;
  healAmount?: number;
  statusEffect?: string;
  cooldown: number;
}

export interface Creature {
  id: string;
  speciesId: string;
  name: string;
  level: number;
  experience: number;
  experienceToNext: number;
  stats: CreatureStats;
  abilities: CreatureAbility[];
  evolutionStage: number;
  evolutionRequirements?: {
    level: number;
    experience: number;
    materials: Record<string, number>;
  };
  type: CreatureType;
  rarity: CreatureRarity;
  capturedAt: Date;
  ownerId: string;
  isShiny: boolean;
  nickname?: string;
}

export interface StarSystemResources {
  quantumEnergy: number;
  rareMaterials: string[];
  discoveryBonus: number;
}

export interface StarSystemUnlockRequirements {
  level: number;
  prerequisiteSystems: string[];
  allianceRequired?: boolean;
  questCompleted?: string;
}

export interface StarSystem {
  id: string;
  name: string;
  description: string;
  type: StarSystemType;
  difficulty: number;
  availableSpecies: string[];
  resources: StarSystemResources;
  unlockRequirements: StarSystemUnlockRequirements;
  explorationCost: number;
  discoveredBy: string[];
  isHidden: boolean;
  coordinates: {
    x: number;
    y: number;
    z: number;
  };
}

export interface AllianceMember {
  playerId: string;
  username: string;
  role: 'leader' | 'officer' | 'member';
  joinedAt: Date;
  contributionScore: number;
}

export interface AllianceSharedResources {
  quantumEnergy: number;
  materials: Record<string, number>;
  weeklyContributions: Record<string, number>;
}

export interface Alliance {
  id: string;
  name: string;
  description: string;
  tag: string;
  leaderId: string;
  members: AllianceMember[];
  maxMembers: number;
  sharedResources: AllianceSharedResources;
  achievements: string[];
  level: number;
  experience: number;
  isPublic: boolean;
  requirements: {
    minLevel: number;
    applicationRequired: boolean;
  };
  createdAt: Date;
  lastActive: Date;
  // Reddit integration fields
  subredditId?: string;
  subredditName?: string;
  crossSubredditAlliance?: boolean;
  leaderboardRank?: number;
}

export interface Battle {
  id: string;
  player1Id: string;
  player2Id: string;
  player1Creatures: string[];
  player2Creatures: string[];
  currentTurn: string;
  turnNumber: number;
  state: BattleState;
  winner?: string;
  rewards?: {
    quantumEnergy: number;
    experience: number;
    materials: Record<string, number>;
  };
  startedAt: Date;
  completedAt?: Date;
}

export interface GameSession {
  player: Player;
  creatures: Creature[];
  currentSystem?: string;
  currentState: GameState;
  activeBattle?: string;
  lastSaved: Date;
  sessionStarted: Date;
}

// Validation schemas
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface PlayerValidation {
  validateUsername(username: string): ValidationResult;
  validateLevel(level: number): ValidationResult;
  validateQuantumEnergy(energy: number): ValidationResult;
}

export interface CreatureValidation {
  validateStats(stats: CreatureStats): ValidationResult;
  validateCreatureLevel(level: number, experience: number): ValidationResult;
  validateEvolution(creature: Creature): ValidationResult;
}

export interface StarSystemValidation {
  validateDifficulty(difficulty: number): ValidationResult;
  validateCoordinates(coordinates: { x: number; y: number; z: number }): ValidationResult;
  validateUnlockRequirements(requirements: StarSystemUnlockRequirements): ValidationResult;
}

// Game action types
export type GameAction = 
  | { type: 'EXPLORE_SYSTEM'; systemId: string; energyCost: number }
  | { type: 'CAPTURE_CREATURE'; creatureId: string; captureAttempt: number }
  | { type: 'START_BATTLE'; opponentId: string; creatureIds: string[] }
  | { type: 'EVOLVE_CREATURE'; creatureId: string; materials: Record<string, number> }
  | { type: 'JOIN_ALLIANCE'; allianceId: string; applicationMessage?: string }
  | { type: 'LEAVE_ALLIANCE'; allianceId: string }
  | { type: 'USE_ABILITY'; creatureId: string; abilityId: string; targetId?: string }
  | { type: 'SAVE_GAME' }
  | { type: 'LOAD_GAME'; playerId: string };

// Error types
export interface GameError {
  code: string;
  message: string;
  details?: Record<string, any>;
  timestamp: Date;
}

export enum ErrorCode {
  INVALID_ACTION = 'INVALID_ACTION',
  INSUFFICIENT_RESOURCES = 'INSUFFICIENT_RESOURCES',
  CREATURE_NOT_FOUND = 'CREATURE_NOT_FOUND',
  SYSTEM_LOCKED = 'SYSTEM_LOCKED',
  BATTLE_ERROR = 'BATTLE_ERROR',
  ALLIANCE_ERROR = 'ALLIANCE_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  STORAGE_ERROR = 'STORAGE_ERROR'
}

// Reddit Integration Types

export interface RedditContext {
  subredditName: string;
  subredditId: string;
  postId: string;
  userId: string;
  username: string;
  userKarma: number;
  isModerator: boolean;
  isSubscriber: boolean;
}

export interface CommunityEvent {
  id: string;
  name: string;
  description: string;
  subredditId: string;
  subredditName: string;
  startDate: Date;
  endDate: Date;
  participants: string[];
  rewards: {
    quantumEnergy: number;
    exclusiveCreatures: string[];
    cosmetics: string[];
    specialAbilities: string[];
  };
  goals: {
    totalCreaturesCaptured: number;
    totalBattlesWon: number;
    totalSystemsExplored: number;
    totalAlliancesFormed: number;
  };
  progress: {
    creaturesCaptured: number;
    battlesWon: number;
    systemsExplored: number;
    alliancesFormed: number;
  };
  isActive: boolean;
  isCrossSubreddit: boolean;
  participatingSubreddits: string[];
  createdBy: string;
  createdAt: Date;
}

export enum BattleChallengeStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  DECLINED = 'declined',
  COMPLETED = 'completed',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled'
}

export interface BattleChallenge {
  id: string;
  challengerId: string;
  challengerUsername: string;
  challengedId: string;
  challengedUsername: string;
  commentId: string;
  postId: string;
  subredditId: string;
  subredditName: string;
  status: BattleChallengeStatus;
  battleId?: string;
  wager?: {
    quantumEnergy: number;
    materials: Record<string, number>;
  };
  spectatorCount: number;
  isPublic: boolean;
  createdAt: Date;
  expiresAt: Date;
  acceptedAt?: Date;
  completedAt?: Date;
}

export interface CreatureShowcase {
  id: string;
  creatureId: string;
  playerId: string;
  playerUsername: string;
  postId: string;
  subredditId: string;
  title: string;
  description: string;
  upvotes: number;
  downvotes: number;
  comments: number;
  quantumEnergyEarned: number;
  isFeatured: boolean;
  createdAt: Date;
  lastUpdated: Date;
}

export interface KarmaReward {
  playerId: string;
  karmaAmount: number;
  quantumEnergyBonus: number;
  specialUnlocks: string[];
  tier: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';
  lastCalculated: Date;
}

export interface SubredditGameInstance {
  subredditId: string;
  subredditName: string;
  totalPlayers: number;
  activePlayers: number;
  totalCreaturesCaptured: number;
  totalBattles: number;
  topAlliances: string[];
  leaderboard: {
    playerId: string;
    username: string;
    level: number;
    score: number;
  }[];
  activeEvents: string[];
  customRules?: {
    starterCreaturePool: string[];
    energyMultiplier: number;
    captureRateModifier: number;
    allowCrossSubredditBattles: boolean;
  };
  createdAt: Date;
  lastActive: Date;
}