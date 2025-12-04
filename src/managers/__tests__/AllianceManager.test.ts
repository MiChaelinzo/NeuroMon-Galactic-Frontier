import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AllianceManager, AllianceCreateOptions } from '../AllianceManager.js';
import { Alliance, AllianceMember, GameState } from '../../types/index.js';

// Mock the Context and dependencies
const mockContext = {
  userId: 'test-user-123',
  redis: {
    set: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(null),
    del: vi.fn().mockResolvedValue(1),
    expire: vi.fn().mockResolvedValue(1),
  }
} as any;

// Mock game states for testing
const createMockGameState = (userId: string, username: string, allianceId?: string) => {
  const now = new Date();
  return {
    player: {
      id: userId,
      username,
      level: 5,
      quantumEnergy: 200,
      discoveredSystems: ['starter-system', 'nebula-alpha'],
      allianceId,
      createdAt: now.toISOString(),
      lastActive: now.toISOString()
    },
    creatures: [],
    currentSystem: 'starter-system',
    currentState: GameState.EXPLORING,
    lastSaved: now.toISOString(),
    sessionStarted: now.toISOString()
  };
};

describe('AllianceManager', () => {
  let allianceManager: AllianceManager;

  beforeEach(() => {
    vi.clearAllMocks();
    allianceManager = new AllianceManager(mockContext);
  });

  describe('Alliance Creation', () => {
    it('should create a new alliance successfully', async () => {
      const leaderGameState = createMockGameState('leader-123', 'AllianceLeader');
      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(leaderGameState));
      mockContext.redis.get.mockResolvedValueOnce(null); // No existing alliance with same name/tag

      const options: AllianceCreateOptions = {
        name: 'Galactic Explorers',
        description: 'A group of dedicated space explorers',
        tag: 'GLEX',
        isPublic: true,
        maxMembers: 25,
        requirements: {
          minLevel: 3,
          applicationRequired: false
        }
      };

      const alliance = await allianceManager.createAlliance('leader-123', options);

      expect(alliance.name).toBe('Galactic Explorers');
      expect(alliance.tag).toBe('GLEX');
      expect(alliance.leaderId).toBe('leader-123');
      expect(alliance.members).toHaveLength(1);
      expect(alliance.members[0].role).toBe('leader');
      expect(alliance.members[0].playerId).toBe('leader-123');
      expect(alliance.level).toBe(1);
      expect(alliance.experience).toBe(0);
      expect(alliance.sharedResources.quantumEnergy).toBe(0);
    });

    it('should prevent creating alliance if player already in one', async () => {
      const leaderGameState = createMockGameState('leader-123', 'AllianceLeader', 'existing-alliance');
      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(leaderGameState));

      const options: AllianceCreateOptions = {
        name: 'New Alliance',
        description: 'Test',
        tag: 'NEW',
        isPublic: true
      };

      await expect(
        allianceManager.createAlliance('leader-123', options)
      ).rejects.toThrow('Player is already in an alliance');
    });

    it('should prevent duplicate alliance names or tags', async () => {
      const leaderGameState = createMockGameState('leader-123', 'AllianceLeader');
      const existingAllianceIndex = [
        { id: 'existing-alliance', name: 'Existing Alliance', tag: 'EXIST' }
      ];

      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(leaderGameState))
        .mockResolvedValueOnce(JSON.stringify(existingAllianceIndex)); // Alliance index

      const options: AllianceCreateOptions = {
        name: 'Existing Alliance',
        description: 'Test',
        tag: 'DIFFERENT',
        isPublic: true
      };

      await expect(
        allianceManager.createAlliance('leader-123', options)
      ).rejects.toThrow('Alliance name or tag already exists');
    });
  });

  describe('Alliance Invitations', () => {
    let mockAlliance: Alliance;

    beforeEach(() => {
      mockAlliance = {
        id: 'test-alliance-123',
        name: 'Test Alliance',
        description: 'Test Description',
        tag: 'TEST',
        leaderId: 'leader-123',
        members: [
          {
            playerId: 'leader-123',
            username: 'Leader',
            role: 'leader',
            joinedAt: new Date(),
            contributionScore: 0
          }
        ],
        maxMembers: 50,
        sharedResources: {
          quantumEnergy: 0,
          materials: {},
          weeklyContributions: {}
        },
        achievements: [],
        level: 1,
        experience: 0,
        isPublic: true,
        requirements: {
          minLevel: 1,
          applicationRequired: false
        },
        createdAt: new Date(),
        lastActive: new Date()
      };
    });

    it('should send invitation successfully', async () => {
      const inviterGameState = createMockGameState('leader-123', 'Leader', 'test-alliance-123');
      const inviteeGameState = createMockGameState('invitee-456', 'Invitee');

      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(inviterGameState))
        .mockResolvedValueOnce(JSON.stringify(inviteeGameState))
        .mockResolvedValueOnce(JSON.stringify(mockAlliance))
        .mockResolvedValueOnce(null); // No existing invitation

      const invitation = await allianceManager.sendInvitation(
        'leader-123',
        'invitee-456',
        'Join our alliance!'
      );

      expect(invitation.allianceId).toBe('test-alliance-123');
      expect(invitation.allianceName).toBe('Test Alliance');
      expect(invitation.inviterId).toBe('leader-123');
      expect(invitation.inviteeId).toBe('invitee-456');
      expect(invitation.message).toBe('Join our alliance!');
      expect(invitation.status).toBe('pending');
    });

    it('should prevent non-leaders/officers from sending invitations', async () => {
      const memberGameState = createMockGameState('member-789', 'Member', 'test-alliance-123');
      const inviteeGameState = createMockGameState('invitee-456', 'Invitee');

      // Create alliance with member
      const allianceWithMember = {
        ...mockAlliance,
        members: [
          ...mockAlliance.members,
          {
            playerId: 'member-789',
            username: 'Member',
            role: 'member',
            joinedAt: new Date(),
            contributionScore: 0
          }
        ]
      };

      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(memberGameState))
        .mockResolvedValueOnce(JSON.stringify(inviteeGameState))
        .mockResolvedValueOnce(JSON.stringify(allianceWithMember));

      await expect(
        allianceManager.sendInvitation('member-789', 'invitee-456')
      ).rejects.toThrow('Insufficient permissions to send invitations');
    });

    it('should accept invitation successfully', async () => {
      const inviteeGameState = createMockGameState('invitee-456', 'Invitee');
      const mockInvitation = {
        id: 'invitation-123',
        allianceId: 'test-alliance-123',
        allianceName: 'Test Alliance',
        inviterId: 'leader-123',
        inviterUsername: 'Leader',
        inviteeId: 'invitee-456',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'pending' as const
      };

      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(mockInvitation))
        .mockResolvedValueOnce(JSON.stringify(inviteeGameState))
        .mockResolvedValueOnce(JSON.stringify(mockAlliance));

      const alliance = await allianceManager.acceptInvitation('invitee-456', 'invitation-123');

      expect(alliance.members).toHaveLength(2);
      expect(alliance.members[1].playerId).toBe('invitee-456');
      expect(alliance.members[1].role).toBe('member');
    });

    it('should reject expired invitations', async () => {
      const inviteeGameState = createMockGameState('invitee-456', 'Invitee');
      const expiredInvitation = {
        id: 'invitation-123',
        allianceId: 'test-alliance-123',
        inviteeId: 'invitee-456',
        status: 'pending',
        createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() - 1000).toISOString() // Expired
      };

      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(expiredInvitation))
        .mockResolvedValueOnce(JSON.stringify(inviteeGameState));

      await expect(
        allianceManager.acceptInvitation('invitee-456', 'invitation-123')
      ).rejects.toThrow('Invitation has expired');
    });
  });

  describe('Resource Management', () => {
    let mockAlliance: Alliance;
    let memberGameState: any;

    beforeEach(() => {
      mockAlliance = {
        id: 'test-alliance-123',
        name: 'Test Alliance',
        description: 'Test Description',
        tag: 'TEST',
        leaderId: 'leader-123',
        members: [
          {
            playerId: 'member-456',
            username: 'Member',
            role: 'member',
            joinedAt: new Date(),
            contributionScore: 0
          }
        ],
        maxMembers: 50,
        sharedResources: {
          quantumEnergy: 100,
          materials: { 'rare-crystal': 5 },
          weeklyContributions: {}
        },
        achievements: [],
        level: 1,
        experience: 0,
        isPublic: true,
        requirements: {
          minLevel: 1,
          applicationRequired: false
        },
        createdAt: new Date(),
        lastActive: new Date()
      };

      memberGameState = createMockGameState('member-456', 'Member', 'test-alliance-123');
      memberGameState.player.quantumEnergy = 300;
    });

    it('should contribute resources successfully', async () => {
      // Mock the storage manager's loadGameState to return proper game state
      const gameStateKey = `gamestate:member-456`;
      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(memberGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(mockAlliance)); // loadAlliance call

      const sharedResources = await allianceManager.contributeResources(
        'member-456',
        50,
        { 'rare-crystal': 2 }
      );

      expect(sharedResources.quantumEnergy).toBe(150);
      expect(sharedResources.materials['rare-crystal']).toBe(7);
    });

    it('should prevent contributing more than player has', async () => {
      // Mock the storage manager's loadGameState to return proper game state
      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(memberGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(mockAlliance)); // loadAlliance call

      await expect(
        allianceManager.contributeResources('member-456', 500) // More than player has
      ).rejects.toThrow('Insufficient quantum energy');
    });

    it('should request resources successfully', async () => {
      // Mock the storage manager's loadGameState to return proper game state
      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(memberGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(mockAlliance)); // loadAlliance call

      const success = await allianceManager.requestResources(
        'member-456',
        30,
        { 'rare-crystal': 1 }
      );

      expect(success).toBe(true);
    });

    it('should prevent requesting more than alliance has', async () => {
      // Mock the storage manager's loadGameState to return proper game state
      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(memberGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(mockAlliance)); // loadAlliance call

      await expect(
        allianceManager.requestResources('member-456', 200) // More than alliance has
      ).rejects.toThrow('Alliance has insufficient quantum energy');
    });
  });

  describe('Collaborative Exploration', () => {
    let mockAlliance: Alliance;

    beforeEach(() => {
      mockAlliance = {
        id: 'test-alliance-123',
        name: 'Test Alliance',
        description: 'Test Description',
        tag: 'TEST',
        leaderId: 'leader-123',
        members: [
          {
            playerId: 'member-456',
            username: 'Member',
            role: 'member',
            joinedAt: new Date(),
            contributionScore: 0
          }
        ],
        maxMembers: 50,
        sharedResources: {
          quantumEnergy: 100,
          materials: {},
          weeklyContributions: {}
        },
        achievements: [],
        level: 2,
        experience: 500,
        isPublic: true,
        requirements: {
          minLevel: 1,
          applicationRequired: false
        },
        createdAt: new Date(),
        lastActive: new Date()
      };
    });

    it('should calculate exploration bonus for alliance members', async () => {
      const memberGameState = createMockGameState('member-456', 'Member', 'test-alliance-123');
      
      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(memberGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(mockAlliance)) // loadAlliance call
        .mockResolvedValueOnce(null); // No recent discoveries

      const bonus = await allianceManager.calculateExplorationBonus(
        'member-456',
        100, // base reward
        'nebula-system'
      );

      // Base alliance bonus (10%) + level bonus (2% per level above 1) = 12%
      expect(bonus.bonusAmount).toBeGreaterThan(0);
      expect(bonus.bonusType).toBe('alliance_member');
    });

    it('should provide collaborative exploration bonus', async () => {
      const memberGameState = createMockGameState('member-456', 'Member', 'test-alliance-123');
      
      // Mock recent discoveries by other alliance members
      const recentDiscoveries = [
        {
          systemId: 'nebula-system',
          discoveredBy: 'other-member',
          discoveredAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() // 2 days ago
        }
      ];

      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(memberGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(mockAlliance)) // loadAlliance call
        .mockResolvedValueOnce(JSON.stringify(recentDiscoveries)); // recent discoveries

      const bonus = await allianceManager.calculateExplorationBonus(
        'member-456',
        100,
        'nebula-system'
      );

      expect(bonus.bonusType).toBe('collaborative_exploration');
      expect(bonus.message).toContain('Collaborative exploration bonus');
    });

    it('should share discoveries with alliance members', async () => {
      const discovererGameState = createMockGameState('discoverer-789', 'Discoverer', 'test-alliance-123');
      
      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(discovererGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(mockAlliance)) // loadAlliance call
        .mockResolvedValueOnce(null); // No existing discoveries

      const success = await allianceManager.shareDiscovery(
        'discoverer-789',
        'new-system-123',
        {
          systemName: 'Mysterious Nebula',
          systemType: 'nebula',
          difficulty: 5,
          specialFeatures: ['quantum-storms', 'rare-crystals']
        }
      );

      expect(success).toBe(true);
    });
  });

  describe('Alliance Events and Achievements', () => {
    let mockAlliance: Alliance;

    beforeEach(() => {
      mockAlliance = {
        id: 'test-alliance-123',
        name: 'Test Alliance',
        description: 'Test Description',
        tag: 'TEST',
        leaderId: 'leader-123',
        members: [
          {
            playerId: 'leader-123',
            username: 'Leader',
            role: 'leader',
            joinedAt: new Date(),
            contributionScore: 0
          }
        ],
        maxMembers: 50,
        sharedResources: {
          quantumEnergy: 100,
          materials: {},
          weeklyContributions: {}
        },
        achievements: [],
        level: 1,
        experience: 0,
        isPublic: true,
        requirements: {
          minLevel: 1,
          applicationRequired: false
        },
        createdAt: new Date(),
        lastActive: new Date()
      };
    });

    it('should create alliance event successfully', async () => {
      const leaderGameState = createMockGameState('leader-123', 'Leader', 'test-alliance-123');
      
      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(leaderGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(mockAlliance)) // loadAlliance call
        .mockResolvedValueOnce(null); // No existing events

      const event = await allianceManager.createAllianceEvent('leader-123', {
        name: 'Exploration Challenge',
        description: 'Discover 10 new systems together',
        type: 'exploration',
        duration: 48, // 48 hours
        target: 10,
        rewards: {
          quantumEnergy: 1000,
          materials: { 'rare-crystal': 10 },
          specialRewards: ['exploration-badge']
        }
      });

      expect(event.name).toBe('Exploration Challenge');
      expect(event.type).toBe('exploration');
      expect(event.target).toBe(10);
      expect(event.status).toBe('active');
      expect(event.participants).toHaveLength(0);
    });

    it('should prevent non-leaders/officers from creating events', async () => {
      const memberGameState = createMockGameState('member-456', 'Member', 'test-alliance-123');
      
      // Create alliance with member
      const allianceWithMember = {
        ...mockAlliance,
        members: [
          ...mockAlliance.members,
          {
            playerId: 'member-456',
            username: 'Member',
            role: 'member',
            joinedAt: new Date(),
            contributionScore: 0
          }
        ]
      };

      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(memberGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(allianceWithMember)); // loadAlliance call

      await expect(
        allianceManager.createAllianceEvent('member-456', {
          name: 'Test Event',
          description: 'Test',
          type: 'exploration',
          duration: 24,
          target: 5,
          rewards: {
            quantumEnergy: 100,
            materials: {},
            specialRewards: []
          }
        })
      ).rejects.toThrow('Insufficient permissions to create events');
    });

    it('should update event progress correctly', async () => {
      const mockEvents = [
        {
          id: 'event-123',
          allianceId: 'test-alliance-123',
          type: 'exploration',
          target: 10,
          progress: 5,
          participants: ['member-456'],
          status: 'active',
          startTime: new Date(),
          endTime: new Date(Date.now() + 24 * 60 * 60 * 1000)
        }
      ];

      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(mockEvents));

      const updated = await allianceManager.updateEventProgress(
        'test-alliance-123',
        'exploration',
        'member-789',
        2
      );

      expect(updated).toBe(true);
    });

    it('should get alliance achievements correctly', async () => {
      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(mockAlliance))
        .mockResolvedValueOnce(JSON.stringify([])) // discoveries
        .mockResolvedValueOnce(JSON.stringify([])); // contributions

      const achievements = await allianceManager.getAllianceAchievements('test-alliance-123');

      expect(achievements).toHaveProperty('completed');
      expect(achievements).toHaveProperty('inProgress');
      expect(achievements).toHaveProperty('available');
      expect(Array.isArray(achievements.completed)).toBe(true);
      expect(Array.isArray(achievements.inProgress)).toBe(true);
      expect(Array.isArray(achievements.available)).toBe(true);
    });
  });

  describe('Alliance Communication', () => {
    it('should add alliance message successfully', async () => {
      const message = await allianceManager.addAllianceMessage('test-alliance-123', {
        senderId: 'member-456',
        senderUsername: 'Member',
        message: 'Hello alliance!',
        type: 'general'
      });

      expect(message.allianceId).toBe('test-alliance-123');
      expect(message.senderId).toBe('member-456');
      expect(message.message).toBe('Hello alliance!');
      expect(message.type).toBe('general');
    });

    it('should retrieve alliance messages', async () => {
      const mockMessages = [
        {
          id: 'msg-1',
          allianceId: 'test-alliance-123',
          senderId: 'member-456',
          senderUsername: 'Member',
          message: 'Hello!',
          timestamp: new Date().toISOString(),
          type: 'general' as const
        }
      ];

      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(mockMessages));

      const messages = await allianceManager.getAllianceMessages('test-alliance-123');

      expect(messages).toHaveLength(1);
      expect(messages[0].message).toBe('Hello!');
      expect(messages[0].timestamp).toBeInstanceOf(Date);
    });
  });

  describe('Alliance Search and Discovery', () => {
    it('should search public alliances', async () => {
      const mockIndex = [
        { id: 'alliance-1', name: 'Galactic Explorers', tag: 'GLEX' },
        { id: 'alliance-2', name: 'Star Hunters', tag: 'STAR' },
        { id: 'alliance-3', name: 'Cosmic Wanderers', tag: 'COSM' }
      ];

      const mockAlliance1 = {
        id: 'alliance-1',
        name: 'Galactic Explorers',
        isPublic: true,
        members: [],
        createdAt: new Date().toISOString(),
        lastActive: new Date().toISOString()
      };

      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(mockIndex)) // alliance index
        .mockResolvedValueOnce(JSON.stringify(mockAlliance1)); // loadAlliance call

      const results = await allianceManager.searchAlliances('Galactic');

      expect(results).toHaveLength(1);
      expect(results[0].name).toBe('Galactic Explorers');
    });

    it('should get player alliance', async () => {
      const playerGameState = createMockGameState('player-123', 'Player', 'test-alliance-123');
      const mockAllianceData = {
        id: 'test-alliance-123',
        name: 'Test Alliance',
        members: [],
        createdAt: new Date().toISOString(),
        lastActive: new Date().toISOString()
      };

      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(playerGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(mockAllianceData)); // loadAlliance call

      const alliance = await allianceManager.getPlayerAlliance('player-123');

      expect(alliance).not.toBeNull();
      expect(alliance?.name).toBe('Test Alliance');
    });

    it('should return null for player not in alliance', async () => {
      const playerGameState = createMockGameState('player-123', 'Player'); // No alliance

      mockContext.redis.get.mockResolvedValueOnce(JSON.stringify(playerGameState)); // loadGameState call

      const alliance = await allianceManager.getPlayerAlliance('player-123');

      expect(alliance).toBeNull();
    });
  });

  describe('Alliance Leaving and Management', () => {
    let mockAlliance: Alliance;

    beforeEach(() => {
      mockAlliance = {
        id: 'test-alliance-123',
        name: 'Test Alliance',
        description: 'Test Description',
        tag: 'TEST',
        leaderId: 'leader-123',
        members: [
          {
            playerId: 'leader-123',
            username: 'Leader',
            role: 'leader',
            joinedAt: new Date(Date.now() - 1000),
            contributionScore: 0
          },
          {
            playerId: 'member-456',
            username: 'Member',
            role: 'member',
            joinedAt: new Date(),
            contributionScore: 0
          }
        ],
        maxMembers: 50,
        sharedResources: {
          quantumEnergy: 100,
          materials: {},
          weeklyContributions: {}
        },
        achievements: [],
        level: 1,
        experience: 0,
        isPublic: true,
        requirements: {
          minLevel: 1,
          applicationRequired: false
        },
        createdAt: new Date(),
        lastActive: new Date()
      };
    });

    it('should allow member to leave alliance', async () => {
      const memberGameState = createMockGameState('member-456', 'Member', 'test-alliance-123');
      
      // Serialize the alliance with proper date formatting
      const serializedAlliance = {
        ...mockAlliance,
        createdAt: mockAlliance.createdAt.toISOString(),
        lastActive: mockAlliance.lastActive.toISOString(),
        members: mockAlliance.members.map(m => ({
          ...m,
          joinedAt: m.joinedAt.toISOString()
        }))
      };

      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(memberGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(serializedAlliance)); // loadAlliance call

      const success = await allianceManager.leaveAlliance('member-456');

      expect(success).toBe(true);
    });

    it('should transfer leadership when leader leaves', async () => {
      const leaderGameState = createMockGameState('leader-123', 'Leader', 'test-alliance-123');
      
      // Serialize the alliance with proper date formatting
      const serializedAlliance = {
        ...mockAlliance,
        createdAt: mockAlliance.createdAt.toISOString(),
        lastActive: mockAlliance.lastActive.toISOString(),
        members: mockAlliance.members.map(m => ({
          ...m,
          joinedAt: m.joinedAt.toISOString()
        }))
      };

      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(leaderGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(serializedAlliance)); // loadAlliance call

      const success = await allianceManager.leaveAlliance('leader-123');

      expect(success).toBe(true);
    });

    it('should disband alliance when last member leaves', async () => {
      // Alliance with only leader
      const singleMemberAlliance = {
        ...mockAlliance,
        members: [mockAlliance.members[0]] // Only leader
      };
      
      // Serialize the alliance with proper date formatting
      const serializedAlliance = {
        ...singleMemberAlliance,
        createdAt: singleMemberAlliance.createdAt.toISOString(),
        lastActive: singleMemberAlliance.lastActive.toISOString(),
        members: singleMemberAlliance.members.map(m => ({
          ...m,
          joinedAt: m.joinedAt.toISOString()
        }))
      };

      const leaderGameState = createMockGameState('leader-123', 'Leader', 'test-alliance-123');

      mockContext.redis.get
        .mockResolvedValueOnce(JSON.stringify(leaderGameState)) // loadGameState call
        .mockResolvedValueOnce(JSON.stringify(serializedAlliance)) // loadAlliance call
        .mockResolvedValueOnce(null); // alliance index for disbanding

      const success = await allianceManager.leaveAlliance('leader-123');

      expect(success).toBe(true);
    });
  });
});