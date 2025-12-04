import { Context } from '@devvit/public-api';
import { Alliance, AllianceMember, Player, GameSession, AllianceSharedResources } from '../types/index.js';
import { StorageManager } from '../utils/storage.js';
import { ErrorHandler } from '../utils/errorHandler.js';

export interface AllianceInvitation {
  id: string;
  allianceId: string;
  allianceName: string;
  inviterId: string;
  inviterUsername: string;
  inviteeId: string;
  message?: string;
  createdAt: Date;
  expiresAt: Date;
  status: 'pending' | 'accepted' | 'declined' | 'expired';
}

export interface AllianceApplication {
  id: string;
  allianceId: string;
  applicantId: string;
  applicantUsername: string;
  message?: string;
  createdAt: Date;
  status: 'pending' | 'accepted' | 'declined';
}

export interface AllianceCreateOptions {
  name: string;
  description: string;
  tag: string;
  isPublic: boolean;
  maxMembers?: number;
  requirements?: {
    minLevel: number;
    applicationRequired: boolean;
  };
}

export interface ResourceContribution {
  playerId: string;
  quantumEnergy: number;
  materials: Record<string, number>;
  timestamp: Date;
}

export interface AllianceMessage {
  id: string;
  allianceId: string;
  senderId: string;
  senderUsername: string;
  message: string;
  timestamp: Date;
  type: 'general' | 'announcement' | 'system';
}

export class AllianceManager {
  private context: Context;
  private storageManager: StorageManager;

  constructor(context: Context) {
    this.context = context;
    this.storageManager = new StorageManager(context);
  }

  /**
   * Create a new alliance
   */
  async createAlliance(
    leaderId: string,
    options: AllianceCreateOptions
  ): Promise<Alliance> {
    try {
      // Validate player exists and is not already in an alliance
      const gameState = await this.storageManager.loadGameState(leaderId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      if (gameState.player.allianceId) {
        throw new Error('Player is already in an alliance');
      }

      // Check if alliance name or tag is already taken
      const nameExists = await this.findAllianceByNameOrTag(options.name, options.tag);
      if (nameExists) {
        throw new Error('Alliance name or tag already exists');
      }

      // Generate alliance ID
      const allianceId = `alliance_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Create leader member
      const leaderMember: AllianceMember = {
        playerId: leaderId,
        username: gameState.player.username,
        role: 'leader',
        joinedAt: new Date(),
        contributionScore: 0
      };

      // Create alliance
      const alliance: Alliance = {
        id: allianceId,
        name: options.name,
        description: options.description,
        tag: options.tag,
        leaderId,
        members: [leaderMember],
        maxMembers: options.maxMembers || 50,
        sharedResources: {
          quantumEnergy: 0,
          materials: {},
          weeklyContributions: {}
        },
        achievements: [],
        level: 1,
        experience: 0,
        isPublic: options.isPublic,
        requirements: options.requirements || {
          minLevel: 1,
          applicationRequired: false
        },
        createdAt: new Date(),
        lastActive: new Date()
      };

      // Save alliance
      await this.saveAlliance(alliance);

      // Update player's alliance ID
      gameState.player.allianceId = allianceId;
      await this.storageManager.saveGameState(leaderId, gameState);

      // Add to alliance index
      await this.addToAllianceIndex(allianceId, options.name, options.tag);

      // Send welcome message
      await this.addAllianceMessage(allianceId, {
        senderId: 'system',
        senderUsername: 'System',
        message: `Welcome to ${options.name}! Alliance created successfully.`,
        type: 'system'
      });

      console.log(`Alliance created: ${options.name} (${allianceId}) by ${gameState.player.username}`);
      return alliance;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, leaderId);
      ErrorHandler.logError(gameError);
      throw error; // Throw original error to preserve specific error messages
    }
  }

  /**
   * Send alliance invitation
   */
  async sendInvitation(
    inviterId: string,
    inviteeId: string,
    message?: string
  ): Promise<AllianceInvitation> {
    try {
      // Validate inviter
      const inviterState = await this.storageManager.loadGameState(inviterId);
      if (!inviterState || !inviterState.player.allianceId) {
        throw new Error('Inviter must be in an alliance');
      }

      // Validate invitee
      const inviteeState = await this.storageManager.loadGameState(inviteeId);
      if (!inviteeState) {
        throw new Error('Invitee not found');
      }

      if (inviteeState.player.allianceId) {
        throw new Error('Player is already in an alliance');
      }

      // Get alliance and check permissions
      const alliance = await this.loadAlliance(inviterState.player.allianceId);
      if (!alliance) {
        throw new Error('Alliance not found');
      }

      const inviterMember = alliance.members.find(m => m.playerId === inviterId);
      if (!inviterMember || (inviterMember.role !== 'leader' && inviterMember.role !== 'officer')) {
        throw new Error('Insufficient permissions to send invitations');
      }

      // Check if alliance has space
      if (alliance.members.length >= alliance.maxMembers) {
        throw new Error('Alliance is at maximum capacity');
      }

      // Check for existing pending invitation
      const existingInvitation = await this.getPendingInvitation(inviteeId, alliance.id);
      if (existingInvitation) {
        throw new Error('Invitation already pending');
      }

      // Create invitation
      const invitationId = `inv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const invitation: AllianceInvitation = {
        id: invitationId,
        allianceId: alliance.id,
        allianceName: alliance.name,
        inviterId,
        inviterUsername: inviterState.player.username,
        inviteeId,
        message,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        status: 'pending'
      };

      // Save invitation
      await this.saveInvitation(invitation);

      console.log(`Alliance invitation sent: ${alliance.name} -> ${inviteeState.player.username}`);
      return invitation;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, inviterId);
      ErrorHandler.logError(gameError);
      throw error; // Throw original error to preserve specific error messages
    }
  }

  /**
   * Accept alliance invitation
   */
  async acceptInvitation(playerId: string, invitationId: string): Promise<Alliance> {
    try {
      // Load invitation
      const invitation = await this.loadInvitation(invitationId);
      if (!invitation) {
        throw new Error('Invitation not found');
      }

      // Check expiration first
      if (invitation.expiresAt < new Date()) {
        throw new Error('Invitation has expired');
      }

      if (invitation.status !== 'pending') {
        throw new Error('Invitation is no longer valid');
      }

      if (invitation.inviteeId !== playerId) {
        throw new Error('Invitation not for this player');
      }

      // Validate player
      const gameState = await this.storageManager.loadGameState(playerId);
      if (!gameState) {
        throw new Error('Player not found');
      }

      if (gameState.player.allianceId) {
        throw new Error('Player is already in an alliance');
      }

      // Load alliance
      const alliance = await this.loadAlliance(invitation.allianceId);
      if (!alliance) {
        throw new Error('Alliance no longer exists');
      }

      // Check alliance capacity
      if (alliance.members.length >= alliance.maxMembers) {
        throw new Error('Alliance is at maximum capacity');
      }

      // Add player to alliance
      const newMember: AllianceMember = {
        playerId,
        username: gameState.player.username,
        role: 'member',
        joinedAt: new Date(),
        contributionScore: 0
      };

      alliance.members.push(newMember);
      alliance.lastActive = new Date();

      // Update alliance
      await this.saveAlliance(alliance);

      // Update player's alliance ID
      gameState.player.allianceId = alliance.id;
      await this.storageManager.saveGameState(playerId, gameState);

      // Update invitation status
      invitation.status = 'accepted';
      await this.saveInvitation(invitation);

      // Send welcome message
      await this.addAllianceMessage(alliance.id, {
        senderId: 'system',
        senderUsername: 'System',
        message: `${gameState.player.username} has joined the alliance!`,
        type: 'system'
      });

      console.log(`Player ${gameState.player.username} joined alliance ${alliance.name}`);
      return alliance;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, playerId);
      ErrorHandler.logError(gameError);
      throw error; // Throw original error to preserve specific error messages
    }
  }

  /**
   * Leave alliance
   */
  async leaveAlliance(playerId: string): Promise<boolean> {
    try {
      const gameState = await this.storageManager.loadGameState(playerId);
      if (!gameState || !gameState.player.allianceId) {
        throw new Error('Player is not in an alliance');
      }

      const alliance = await this.loadAlliance(gameState.player.allianceId);
      if (!alliance) {
        throw new Error('Alliance not found');
      }

      // Check if player is the leader
      if (alliance.leaderId === playerId) {
        // If there are other members, transfer leadership or disband
        if (alliance.members.length > 1) {
          // Transfer leadership to the oldest officer, or oldest member
          const officers = alliance.members.filter(m => m.role === 'officer' && m.playerId !== playerId);
          const newLeader = officers.length > 0 
            ? officers.sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())[0]
            : alliance.members.filter(m => m.playerId !== playerId)
                .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())[0];

          alliance.leaderId = newLeader.playerId;
          newLeader.role = 'leader';

          await this.addAllianceMessage(alliance.id, {
            senderId: 'system',
            senderUsername: 'System',
            message: `${gameState.player.username} has left the alliance. ${newLeader.username} is now the leader.`,
            type: 'system'
          });
        } else {
          // Disband alliance if leader is the only member
          await this.disbandAlliance(alliance.id);
          gameState.player.allianceId = undefined;
          await this.storageManager.saveGameState(playerId, gameState);
          return true;
        }
      } else {
        await this.addAllianceMessage(alliance.id, {
          senderId: 'system',
          senderUsername: 'System',
          message: `${gameState.player.username} has left the alliance.`,
          type: 'system'
        });
      }

      // Remove player from alliance
      alliance.members = alliance.members.filter(m => m.playerId !== playerId);
      alliance.lastActive = new Date();
      await this.saveAlliance(alliance);

      // Update player
      gameState.player.allianceId = undefined;
      await this.storageManager.saveGameState(playerId, gameState);

      console.log(`Player ${gameState.player.username} left alliance ${alliance.name}`);
      return true;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, playerId);
      ErrorHandler.logError(gameError);
      throw error; // Throw original error to preserve specific error messages
    }
  }

  /**
   * Contribute resources to alliance
   */
  async contributeResources(
    playerId: string,
    quantumEnergy: number,
    materials: Record<string, number> = {}
  ): Promise<AllianceSharedResources> {
    try {
      const gameState = await this.storageManager.loadGameState(playerId);
      if (!gameState || !gameState.player.allianceId) {
        throw new Error('Player is not in an alliance');
      }

      // Validate player has enough resources
      if (quantumEnergy > 0 && gameState.player.quantumEnergy < quantumEnergy) {
        throw new Error('Insufficient quantum energy');
      }

      const alliance = await this.loadAlliance(gameState.player.allianceId);
      if (!alliance) {
        throw new Error('Alliance not found');
      }

      // Deduct resources from player
      if (quantumEnergy > 0) {
        gameState.player.quantumEnergy -= quantumEnergy;
      }

      // Add resources to alliance
      alliance.sharedResources.quantumEnergy += quantumEnergy;

      Object.entries(materials).forEach(([material, amount]) => {
        if (amount > 0) {
          alliance.sharedResources.materials[material] = 
            (alliance.sharedResources.materials[material] || 0) + amount;
        }
      });

      // Update member contribution score
      const member = alliance.members.find(m => m.playerId === playerId);
      if (member) {
        member.contributionScore += quantumEnergy + Object.values(materials).reduce((sum, val) => sum + val, 0);
      }

      // Track weekly contributions
      const weekKey = this.getWeekKey();
      alliance.sharedResources.weeklyContributions[weekKey] = 
        (alliance.sharedResources.weeklyContributions[weekKey] || 0) + quantumEnergy;

      alliance.lastActive = new Date();

      // Save changes
      await this.saveAlliance(alliance);
      await this.storageManager.saveGameState(playerId, gameState);

      // Log contribution
      const contribution: ResourceContribution = {
        playerId,
        quantumEnergy,
        materials,
        timestamp: new Date()
      };
      await this.logContribution(alliance.id, contribution);

      console.log(`Player ${gameState.player.username} contributed ${quantumEnergy} energy to ${alliance.name}`);
      return alliance.sharedResources;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, playerId);
      ErrorHandler.logError(gameError);
      throw error; // Throw original error to preserve specific error messages
    }
  }

  /**
   * Request resources from alliance
   */
  async requestResources(
    playerId: string,
    quantumEnergy: number,
    materials: Record<string, number> = {}
  ): Promise<boolean> {
    try {
      const gameState = await this.storageManager.loadGameState(playerId);
      if (!gameState || !gameState.player.allianceId) {
        throw new Error('Player is not in an alliance');
      }

      const alliance = await this.loadAlliance(gameState.player.allianceId);
      if (!alliance) {
        throw new Error('Alliance not found');
      }

      // Check if alliance has enough resources
      if (quantumEnergy > 0 && alliance.sharedResources.quantumEnergy < quantumEnergy) {
        throw new Error('Alliance has insufficient quantum energy');
      }

      for (const [material, amount] of Object.entries(materials)) {
        if (amount > 0 && (alliance.sharedResources.materials[material] || 0) < amount) {
          throw new Error(`Alliance has insufficient ${material}`);
        }
      }

      // Deduct resources from alliance
      if (quantumEnergy > 0) {
        alliance.sharedResources.quantumEnergy -= quantumEnergy;
        gameState.player.quantumEnergy += quantumEnergy;
      }

      Object.entries(materials).forEach(([material, amount]) => {
        if (amount > 0) {
          alliance.sharedResources.materials[material] -= amount;
          if (alliance.sharedResources.materials[material] <= 0) {
            delete alliance.sharedResources.materials[material];
          }
        }
      });

      alliance.lastActive = new Date();

      // Save changes
      await this.saveAlliance(alliance);
      await this.storageManager.saveGameState(playerId, gameState);

      console.log(`Player ${gameState.player.username} requested ${quantumEnergy} energy from ${alliance.name}`);
      return true;
    } catch (error) {
      const gameError = ErrorHandler.handleError(error, playerId);
      ErrorHandler.logError(gameError);
      throw error; // Throw original error to preserve specific error messages
    }
  }

  /**
   * Add message to alliance chat
   */
  async addAllianceMessage(
    allianceId: string,
    messageData: {
      senderId: string;
      senderUsername: string;
      message: string;
      type?: 'general' | 'announcement' | 'system';
    }
  ): Promise<AllianceMessage> {
    try {
      const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const allianceMessage: AllianceMessage = {
        id: messageId,
        allianceId,
        senderId: messageData.senderId,
        senderUsername: messageData.senderUsername,
        message: messageData.message,
        timestamp: new Date(),
        type: messageData.type || 'general'
      };

      // Save message
      const key = `alliance:${allianceId}:messages`;
      const serializedMessages = await this.context.redis.get(key);
      const messages = serializedMessages ? JSON.parse(serializedMessages) : [];
      
      // Handle case where messages might not be an array
      if (!Array.isArray(messages)) {
        await this.context.redis.set(key, JSON.stringify([{
          ...allianceMessage,
          timestamp: allianceMessage.timestamp.toISOString()
        }]));
      } else {
        messages.push({
          ...allianceMessage,
          timestamp: allianceMessage.timestamp.toISOString()
        });

        // Keep only last 100 messages
        if (messages.length > 100) {
          messages.splice(0, messages.length - 100);
        }

        await this.context.redis.set(key, JSON.stringify(messages));
      }

      return allianceMessage;
    } catch (error) {
      console.error('Failed to add alliance message:', error);
      throw new Error('Failed to send message');
    }
  }

  /**
   * Get alliance messages
   */
  async getAllianceMessages(allianceId: string, limit: number = 50): Promise<AllianceMessage[]> {
    try {
      const key = `alliance:${allianceId}:messages`;
      const serializedMessages = await this.context.redis.get(key);
      
      if (!serializedMessages) {
        return [];
      }

      const messages = JSON.parse(serializedMessages);
      
      // Handle case where messages might not be an array
      if (!Array.isArray(messages)) {
        return [];
      }
      
      const parsedMessages = messages.map((msg: any) => {
        // Ensure all fields are preserved
        const message: AllianceMessage = {
          id: msg.id,
          allianceId: msg.allianceId,
          senderId: msg.senderId,
          senderUsername: msg.senderUsername,
          message: msg.message,
          timestamp: new Date(msg.timestamp),
          type: msg.type
        };
        return message;
      });
      
      return parsedMessages.slice(-limit);
    } catch (error) {
      console.error('Failed to load alliance messages:', error);
      return [];
    }
  }

  /**
   * Get player's alliance
   */
  async getPlayerAlliance(playerId: string): Promise<Alliance | null> {
    try {
      const gameState = await this.storageManager.loadGameState(playerId);
      if (!gameState) {
        return null;
      }

      // Check if player has an alliance ID
      if (!gameState.player.allianceId) {
        return null;
      }

      // Load and return the alliance
      const alliance = await this.loadAlliance(gameState.player.allianceId);
      return alliance;
    } catch (error) {
      console.error('Failed to get player alliance:', error);
      return null;
    }
  }

  /**
   * Search public alliances
   */
  async searchAlliances(query: string, limit: number = 20): Promise<Alliance[]> {
    try {
      const indexKey = 'alliance:index';
      const serializedIndex = await this.context.redis.get(indexKey);
      
      if (!serializedIndex) {
        return [];
      }

      const index = JSON.parse(serializedIndex);
      
      // Handle case where index might not be an array
      if (!Array.isArray(index)) {
        return [];
      }
      
      const matchingIds = index
        .filter((entry: any) => 
          entry.name.toLowerCase().includes(query.toLowerCase()) ||
          entry.tag.toLowerCase().includes(query.toLowerCase())
        )
        .slice(0, limit)
        .map((entry: any) => entry.id);

      const alliances: Alliance[] = [];
      for (const id of matchingIds) {
        const alliance = await this.loadAlliance(id);
        if (alliance && alliance.isPublic) {
          alliances.push(alliance);
        }
      }

      return alliances;
    } catch (error) {
      console.error('Failed to search alliances:', error);
      return [];
    }
  }

  /**
   * Calculate exploration bonus for alliance members
   */
  async calculateExplorationBonus(
    playerId: string,
    baseReward: number,
    systemId: string
  ): Promise<{ bonusAmount: number; bonusType: string; message: string }> {
    try {
      const gameState = await this.storageManager.loadGameState(playerId);
      if (!gameState || !gameState.player.allianceId) {
        return { bonusAmount: 0, bonusType: 'none', message: 'Not in an alliance' };
      }

      const alliance = await this.loadAlliance(gameState.player.allianceId);
      if (!alliance) {
        return { bonusAmount: 0, bonusType: 'none', message: 'Alliance not found' };
      }

      // Check for collaborative exploration bonus (if other members discovered this system recently)
      const recentDiscoveriesKey = `alliance:${alliance.id}:discoveries`;
      const serializedDiscoveries = await this.context.redis.get(recentDiscoveriesKey);
      
      if (serializedDiscoveries) {
        const discoveries = JSON.parse(serializedDiscoveries);
        const recentDiscovery = discoveries.find((d: any) => 
          d.systemId === systemId && 
          d.discoveredBy !== playerId &&
          new Date(d.discoveredAt).getTime() > Date.now() - 7 * 24 * 60 * 60 * 1000 // Within 7 days
        );

        if (recentDiscovery) {
          const bonusAmount = Math.floor(baseReward * 0.25); // 25% collaborative bonus
          return {
            bonusAmount,
            bonusType: 'collaborative_exploration',
            message: 'Collaborative exploration bonus! Your alliance member discovered this system recently.'
          };
        }
      }

      // Base alliance bonus: 10% + 2% per alliance level above 1
      const allianceLevelBonus = (alliance.level - 1) * 0.02;
      const totalBonusPercent = 0.10 + allianceLevelBonus;
      const bonusAmount = Math.floor(baseReward * totalBonusPercent);

      return {
        bonusAmount,
        bonusType: 'alliance_member',
        message: `Alliance bonus: +${Math.floor(totalBonusPercent * 100)}%`
      };
    } catch (error) {
      console.error('Failed to calculate exploration bonus:', error);
      return { bonusAmount: 0, bonusType: 'none', message: 'Error calculating bonus' };
    }
  }

  /**
   * Share discovery with alliance members
   */
  async shareDiscovery(
    playerId: string,
    systemId: string,
    discoveryData: {
      systemName: string;
      systemType: string;
      difficulty: number;
      specialFeatures: string[];
    }
  ): Promise<boolean> {
    try {
      const gameState = await this.storageManager.loadGameState(playerId);
      if (!gameState || !gameState.player.allianceId) {
        return false;
      }

      const alliance = await this.loadAlliance(gameState.player.allianceId);
      if (!alliance) {
        return false;
      }

      // Record discovery
      const discovery = {
        systemId,
        systemName: discoveryData.systemName,
        systemType: discoveryData.systemType,
        difficulty: discoveryData.difficulty,
        specialFeatures: discoveryData.specialFeatures,
        discoveredBy: playerId,
        discovererUsername: gameState.player.username,
        discoveredAt: new Date().toISOString()
      };

      const discoveriesKey = `alliance:${alliance.id}:discoveries`;
      const serializedDiscoveries = await this.context.redis.get(discoveriesKey);
      const discoveries = serializedDiscoveries ? JSON.parse(serializedDiscoveries) : [];
      
      // Handle case where discoveries might not be an array
      if (!Array.isArray(discoveries)) {
        await this.context.redis.set(discoveriesKey, JSON.stringify([discovery]));
      } else {
        discoveries.push(discovery);

        // Keep only last 100 discoveries
        if (discoveries.length > 100) {
          discoveries.splice(0, discoveries.length - 100);
        }

        await this.context.redis.set(discoveriesKey, JSON.stringify(discoveries));
      }

      // Send alliance message
      await this.addAllianceMessage(alliance.id, {
        senderId: playerId,
        senderUsername: gameState.player.username,
        message: `Discovered ${discoveryData.systemName} (${discoveryData.systemType})! ${discoveryData.specialFeatures.join(', ')}`,
        type: 'system'
      });

      return true;
    } catch (error) {
      console.error('Failed to share discovery:', error);
      return false;
    }
  }

  /**
   * Create alliance event
   */
  async createAllianceEvent(
    creatorId: string,
    eventData: {
      name: string;
      description: string;
      type: string;
      duration: number;
      target: number;
      rewards: {
        quantumEnergy: number;
        materials: Record<string, number>;
        specialRewards: string[];
      };
    }
  ): Promise<any> {
    try {
      const gameState = await this.storageManager.loadGameState(creatorId);
      if (!gameState || !gameState.player.allianceId) {
        throw new Error('Player is not in an alliance');
      }

      const alliance = await this.loadAlliance(gameState.player.allianceId);
      if (!alliance) {
        throw new Error('Alliance not found');
      }

      // Check permissions
      const member = alliance.members.find(m => m.playerId === creatorId);
      if (!member || (member.role !== 'leader' && member.role !== 'officer')) {
        throw new Error('Insufficient permissions to create events');
      }

      // Create event
      const eventId = `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const event = {
        id: eventId,
        allianceId: alliance.id,
        name: eventData.name,
        description: eventData.description,
        type: eventData.type,
        duration: eventData.duration,
        target: eventData.target,
        progress: 0,
        participants: [],
        rewards: eventData.rewards,
        status: 'active',
        createdBy: creatorId,
        startTime: new Date(),
        endTime: new Date(Date.now() + eventData.duration * 60 * 60 * 1000)
      };

      // Save event
      const eventsKey = `alliance:${alliance.id}:events`;
      const serializedEvents = await this.context.redis.get(eventsKey);
      const events = serializedEvents ? JSON.parse(serializedEvents) : [];
      
      events.push({
        ...event,
        startTime: event.startTime.toISOString(),
        endTime: event.endTime.toISOString()
      });

      await this.context.redis.set(eventsKey, JSON.stringify(events));

      // Send announcement
      await this.addAllianceMessage(alliance.id, {
        senderId: creatorId,
        senderUsername: gameState.player.username,
        message: `New alliance event: ${eventData.name}! ${eventData.description}`,
        type: 'announcement'
      });

      return event;
    } catch (error) {
      console.error('Failed to create alliance event:', error);
      throw error;
    }
  }

  /**
   * Update event progress
   */
  async updateEventProgress(
    allianceId: string,
    eventType: string,
    playerId: string,
    progressAmount: number
  ): Promise<boolean> {
    try {
      const eventsKey = `alliance:${allianceId}:events`;
      const serializedEvents = await this.context.redis.get(eventsKey);
      
      if (!serializedEvents) {
        return false;
      }

      const events = JSON.parse(serializedEvents);
      
      // Handle case where events might not be an array
      if (!Array.isArray(events)) {
        return false;
      }
      
      const event = events.find((e: any) => e.type === eventType && e.status === 'active');

      if (!event) {
        return false;
      }

      // Update progress
      event.progress += progressAmount;

      // Add participant if not already in list
      if (!event.participants.includes(playerId)) {
        event.participants.push(playerId);
      }

      // Check if event is complete
      if (event.progress >= event.target) {
        event.status = 'completed';
      }

      await this.context.redis.set(eventsKey, JSON.stringify(events));

      return true;
    } catch (error) {
      console.error('Failed to update event progress:', error);
      return false;
    }
  }

  /**
   * Get alliance achievements
   */
  async getAllianceAchievements(allianceId: string): Promise<{
    completed: any[];
    inProgress: any[];
    available: any[];
  }> {
    try {
      const alliance = await this.loadAlliance(allianceId);
      if (!alliance) {
        return { completed: [], inProgress: [], available: [] };
      }

      // Get alliance statistics
      const discoveriesKey = `alliance:${allianceId}:discoveries`;
      const contributionsKey = `alliance:${allianceId}:contributions`;
      
      const serializedDiscoveries = await this.context.redis.get(discoveriesKey);
      const serializedContributions = await this.context.redis.get(contributionsKey);
      
      const discoveries = serializedDiscoveries ? JSON.parse(serializedDiscoveries) : [];
      const contributions = serializedContributions ? JSON.parse(serializedContributions) : [];

      const totalDiscoveries = Array.isArray(discoveries) ? discoveries.length : 0;
      const totalContributions = Array.isArray(contributions) 
        ? contributions.reduce((sum: number, c: any) => sum + c.quantumEnergy, 0) 
        : 0;
      const memberCount = alliance.members.length;

      // Define achievements
      const allAchievements = [
        {
          id: 'first_member',
          name: 'Growing Alliance',
          description: 'Recruit 5 members',
          target: 5,
          current: memberCount,
          type: 'members'
        },
        {
          id: 'large_alliance',
          name: 'Large Alliance',
          description: 'Recruit 25 members',
          target: 25,
          current: memberCount,
          type: 'members'
        },
        {
          id: 'explorer_alliance',
          name: 'Explorer Alliance',
          description: 'Discover 10 systems as an alliance',
          target: 10,
          current: totalDiscoveries,
          type: 'exploration'
        },
        {
          id: 'generous_alliance',
          name: 'Generous Alliance',
          description: 'Contribute 1000 quantum energy total',
          target: 1000,
          current: totalContributions,
          type: 'contributions'
        },
        {
          id: 'level_5_alliance',
          name: 'Experienced Alliance',
          description: 'Reach alliance level 5',
          target: 5,
          current: alliance.level,
          type: 'level'
        }
      ];

      const completed = allAchievements.filter(a => a.current >= a.target);
      const inProgress = allAchievements.filter(a => a.current > 0 && a.current < a.target);
      const available = allAchievements.filter(a => a.current === 0);

      return { completed, inProgress, available };
    } catch (error) {
      console.error('Failed to get alliance achievements:', error);
      return { completed: [], inProgress: [], available: [] };
    }
  }

  // Private helper methods

  private async saveAlliance(alliance: Alliance): Promise<void> {
    const key = `alliance:${alliance.id}`;
    const serializedAlliance = JSON.stringify({
      ...alliance,
      createdAt: alliance.createdAt.toISOString(),
      lastActive: alliance.lastActive.toISOString(),
      members: alliance.members.map(member => ({
        ...member,
        joinedAt: member.joinedAt.toISOString()
      }))
    });
    
    await this.context.redis.set(key, serializedAlliance);
  }

  private async loadAlliance(allianceId: string): Promise<Alliance | null> {
    try {
      const key = `alliance:${allianceId}`;
      const serializedAlliance = await this.context.redis.get(key);
      
      if (!serializedAlliance) {
        return null;
      }

      const alliance = JSON.parse(serializedAlliance);
      
      // Convert date strings back to Date objects
      alliance.createdAt = new Date(alliance.createdAt);
      alliance.lastActive = new Date(alliance.lastActive);
      
      // Handle case where members might not be an array
      if (Array.isArray(alliance.members)) {
        alliance.members.forEach((member: any) => {
          member.joinedAt = new Date(member.joinedAt);
        });
      }

      return alliance;
    } catch (error) {
      console.error('Failed to load alliance:', error);
      return null;
    }
  }

  private async saveInvitation(invitation: AllianceInvitation): Promise<void> {
    const key = `alliance:invitation:${invitation.id}`;
    const serializedInvitation = JSON.stringify({
      ...invitation,
      createdAt: invitation.createdAt.toISOString(),
      expiresAt: invitation.expiresAt.toISOString()
    });
    
    await this.context.redis.set(key, serializedInvitation);
    
    // Set expiration
    const ttl = Math.floor((invitation.expiresAt.getTime() - Date.now()) / 1000);
    if (ttl > 0) {
      await this.context.redis.expire(key, ttl);
    }
  }

  private async loadInvitation(invitationId: string): Promise<AllianceInvitation | null> {
    try {
      const key = `alliance:invitation:${invitationId}`;
      const serializedInvitation = await this.context.redis.get(key);
      
      if (!serializedInvitation) {
        return null;
      }

      const invitation = JSON.parse(serializedInvitation);
      invitation.createdAt = new Date(invitation.createdAt);
      invitation.expiresAt = new Date(invitation.expiresAt);

      return invitation;
    } catch (error) {
      console.error('Failed to load invitation:', error);
      return null;
    }
  }

  private async getPendingInvitation(playerId: string, allianceId: string): Promise<AllianceInvitation | null> {
    // This is a simplified check - in a real implementation, you'd maintain an index
    // For now, we'll assume no duplicate invitations
    return null;
  }

  private async findAllianceByNameOrTag(name: string, tag: string): Promise<boolean> {
    try {
      const indexKey = 'alliance:index';
      const serializedIndex = await this.context.redis.get(indexKey);
      
      if (!serializedIndex) {
        return false;
      }

      const index = JSON.parse(serializedIndex);
      
      // Handle case where index might not be an array
      if (!Array.isArray(index)) {
        return false;
      }
      
      const existing = index.find((entry: any) => 
        entry.name.toLowerCase() === name.toLowerCase() || 
        entry.tag.toLowerCase() === tag.toLowerCase()
      );

      return !!existing;
    } catch (error) {
      return false;
    }
  }

  private async addToAllianceIndex(allianceId: string, name: string, tag: string): Promise<void> {
    try {
      const indexKey = 'alliance:index';
      const serializedIndex = await this.context.redis.get(indexKey);
      
      const index = serializedIndex ? JSON.parse(serializedIndex) : [];
      index.push({ id: allianceId, name, tag });
      
      await this.context.redis.set(indexKey, JSON.stringify(index));
    } catch (error) {
      console.error('Failed to update alliance index:', error);
    }
  }

  private async disbandAlliance(allianceId: string): Promise<void> {
    try {
      // Remove from index
      const indexKey = 'alliance:index';
      const serializedIndex = await this.context.redis.get(indexKey);
      
      if (serializedIndex) {
        const index = JSON.parse(serializedIndex);
        const filteredIndex = index.filter((entry: any) => entry.id !== allianceId);
        await this.context.redis.set(indexKey, JSON.stringify(filteredIndex));
      }

      // Delete alliance data
      await this.context.redis.del(`alliance:${allianceId}`);
      await this.context.redis.del(`alliance:${allianceId}:messages`);
      await this.context.redis.del(`alliance:${allianceId}:contributions`);
    } catch (error) {
      console.error('Failed to disband alliance:', error);
    }
  }

  private async logContribution(allianceId: string, contribution: ResourceContribution): Promise<void> {
    try {
      const key = `alliance:${allianceId}:contributions`;
      const serializedContributions = await this.context.redis.get(key);
      
      const contributions = serializedContributions ? JSON.parse(serializedContributions) : [];
      contributions.push({
        ...contribution,
        timestamp: contribution.timestamp.toISOString()
      });

      // Keep only last 1000 contributions
      if (contributions.length > 1000) {
        contributions.splice(0, contributions.length - 1000);
      }

      await this.context.redis.set(key, JSON.stringify(contributions));
    } catch (error) {
      console.error('Failed to log contribution:', error);
    }
  }

  private getWeekKey(): string {
    const now = new Date();
    const year = now.getFullYear();
    const week = Math.floor((now.getTime() - new Date(year, 0, 1).getTime()) / (7 * 24 * 60 * 60 * 1000));
    return `${year}-W${week}`;
  }
}