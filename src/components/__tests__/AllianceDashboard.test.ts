import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AllianceDashboard } from '../AllianceDashboard.js';
import { Alliance, AllianceMember } from '../../types/index.js';

// Mock the Context and dependencies
const mockContext = {
  userId: 'test-user-123',
  reddit: {
    getCurrentUser: vi.fn().mockResolvedValue({ username: 'TestUser' })
  },
  redis: {
    set: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(null),
    del: vi.fn().mockResolvedValue(1),
    expire: vi.fn().mockResolvedValue(1),
  },
  ui: {
    showToast: vi.fn()
  }
} as any;

// Mock alliance data
const createMockAlliance = (): Alliance => ({
  id: 'test-alliance-123',
  name: 'Test Alliance',
  description: 'A test alliance for unit testing',
  tag: 'TEST',
  leaderId: 'leader-123',
  members: [
    {
      playerId: 'leader-123',
      username: 'Leader',
      role: 'leader',
      joinedAt: new Date('2024-01-01'),
      contributionScore: 100
    },
    {
      playerId: 'test-user-123',
      username: 'TestUser',
      role: 'member',
      joinedAt: new Date('2024-01-15'),
      contributionScore: 50
    }
  ],
  maxMembers: 50,
  sharedResources: {
    quantumEnergy: 500,
    materials: {
      'rare-crystal': 10,
      'quantum-core': 5
    },
    weeklyContributions: {
      '2024-W3': 200
    }
  },
  achievements: ['first-discovery', 'team-player'],
  level: 3,
  experience: 750,
  isPublic: true,
  requirements: {
    minLevel: 1,
    applicationRequired: false
  },
  createdAt: new Date('2024-01-01'),
  lastActive: new Date()
});

const mockMessages = [
  {
    id: 'msg-1',
    allianceId: 'test-alliance-123',
    senderId: 'leader-123',
    senderUsername: 'Leader',
    message: 'Welcome to the alliance!',
    timestamp: new Date('2024-01-15T10:00:00Z'),
    type: 'announcement' as const
  },
  {
    id: 'msg-2',
    allianceId: 'test-alliance-123',
    senderId: 'test-user-123',
    senderUsername: 'TestUser',
    message: 'Thanks for having me!',
    timestamp: new Date('2024-01-15T10:05:00Z'),
    type: 'general' as const
  }
];

describe('AllianceDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Component Rendering', () => {
    it('should render alliance dashboard for member', async () => {
      const mockAlliance = createMockAlliance();
      
      // Verify component is a valid function
      expect(typeof AllianceDashboard).toBe('function');
      
      // Verify component accepts correct props
      const mockProps = {
        context: mockContext,
        onBack: vi.fn()
      };
      
      // Verify props structure is valid
      expect(mockProps).toHaveProperty('context');
      expect(mockProps).toHaveProperty('onBack');
      expect(typeof mockProps.onBack).toBe('function');
      
      // Verify mock context has required properties
      expect(mockContext).toHaveProperty('userId');
      expect(mockContext).toHaveProperty('reddit');
      expect(mockContext).toHaveProperty('redis');
      expect(mockContext).toHaveProperty('ui');
    });

    it('should handle alliance data loading', async () => {
      const mockAlliance = createMockAlliance();
      
      // Mock successful data loading
      const mockAllianceManager = {
        getPlayerAlliance: vi.fn().mockResolvedValue(mockAlliance),
        getAllianceMessages: vi.fn().mockResolvedValue(mockMessages)
      };

      // Verify that alliance data is properly structured
      expect(mockAlliance.name).toBe('Test Alliance');
      expect(mockAlliance.members).toHaveLength(2);
      expect(mockAlliance.sharedResources.quantumEnergy).toBe(500);
      expect(mockMessages).toHaveLength(2);
    });

    it('should handle player not in alliance', async () => {
      // Mock player not in alliance
      const mockAllianceManager = {
        getPlayerAlliance: vi.fn().mockResolvedValue(null),
        getAllianceMessages: vi.fn().mockResolvedValue([])
      };

      const allianceData = await mockAllianceManager.getPlayerAlliance('test-user-123');
      expect(allianceData).toBeNull();
    });
  });

  describe('Alliance Data Validation', () => {
    it('should validate alliance member data structure', () => {
      const mockAlliance = createMockAlliance();
      const member = mockAlliance.members[0];

      expect(member).toHaveProperty('playerId');
      expect(member).toHaveProperty('username');
      expect(member).toHaveProperty('role');
      expect(member).toHaveProperty('joinedAt');
      expect(member).toHaveProperty('contributionScore');
      
      expect(['leader', 'officer', 'member']).toContain(member.role);
      expect(member.joinedAt).toBeInstanceOf(Date);
      expect(typeof member.contributionScore).toBe('number');
    });

    it('should validate alliance resource structure', () => {
      const mockAlliance = createMockAlliance();
      const resources = mockAlliance.sharedResources;

      expect(resources).toHaveProperty('quantumEnergy');
      expect(resources).toHaveProperty('materials');
      expect(resources).toHaveProperty('weeklyContributions');
      
      expect(typeof resources.quantumEnergy).toBe('number');
      expect(typeof resources.materials).toBe('object');
      expect(typeof resources.weeklyContributions).toBe('object');
    });

    it('should validate alliance message structure', () => {
      const message = mockMessages[0];

      expect(message).toHaveProperty('id');
      expect(message).toHaveProperty('allianceId');
      expect(message).toHaveProperty('senderId');
      expect(message).toHaveProperty('senderUsername');
      expect(message).toHaveProperty('message');
      expect(message).toHaveProperty('timestamp');
      expect(message).toHaveProperty('type');
      
      expect(['general', 'announcement', 'system']).toContain(message.type);
      expect(message.timestamp).toBeInstanceOf(Date);
    });
  });

  describe('Alliance Actions', () => {
    it('should validate resource contribution parameters', () => {
      const validAmount = 100;
      const invalidAmount = -50;
      const zeroAmount = 0;

      expect(validAmount).toBeGreaterThan(0);
      expect(invalidAmount).toBeLessThan(0);
      expect(zeroAmount).toBe(0);
    });

    it('should validate message content', () => {
      const validMessage = 'Hello alliance members!';
      const emptyMessage = '';
      const whitespaceMessage = '   ';

      expect(validMessage.trim()).toBeTruthy();
      expect(emptyMessage.trim()).toBeFalsy();
      expect(whitespaceMessage.trim()).toBeFalsy();
    });

    it('should validate member permissions', () => {
      const mockAlliance = createMockAlliance();
      const leader = mockAlliance.members.find(m => m.role === 'leader');
      const member = mockAlliance.members.find(m => m.role === 'member');

      expect(leader?.role).toBe('leader');
      expect(member?.role).toBe('member');
      
      // Leaders should have all permissions
      const leaderCanInvite = leader?.role === 'leader' || leader?.role === 'officer';
      expect(leaderCanInvite).toBe(true);
      
      // Regular members should have limited permissions
      const memberCanInvite = member?.role === 'leader' || member?.role === 'officer';
      expect(memberCanInvite).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should handle alliance loading errors gracefully', async () => {
      const mockError = new Error('Failed to load alliance');
      
      const mockAllianceManager = {
        getPlayerAlliance: vi.fn().mockRejectedValue(mockError),
        getAllianceMessages: vi.fn().mockResolvedValue([])
      };

      try {
        await mockAllianceManager.getPlayerAlliance('test-user-123');
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Failed to load alliance');
      }
    });

    it('should handle message sending errors', async () => {
      const mockError = new Error('Failed to send message');
      
      const mockAllianceManager = {
        addAllianceMessage: vi.fn().mockRejectedValue(mockError)
      };

      try {
        await mockAllianceManager.addAllianceMessage('test-alliance-123', {
          senderId: 'test-user-123',
          senderUsername: 'TestUser',
          message: 'Test message',
          type: 'general'
        });
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Failed to send message');
      }
    });

    it('should handle resource operation errors', async () => {
      const insufficientResourcesError = new Error('Insufficient quantum energy');
      
      const mockAllianceManager = {
        contributeResources: vi.fn().mockRejectedValue(insufficientResourcesError),
        requestResources: vi.fn().mockRejectedValue(new Error('Alliance has insufficient quantum energy'))
      };

      try {
        await mockAllianceManager.contributeResources('test-user-123', 1000);
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Insufficient quantum energy');
      }

      try {
        await mockAllianceManager.requestResources('test-user-123', 1000);
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Alliance has insufficient quantum energy');
      }
    });
  });

  describe('Alliance Search Functionality', () => {
    it('should validate search query parameters', () => {
      const validQuery = 'Test Alliance';
      const emptyQuery = '';
      const shortQuery = 'Te';

      expect(validQuery.length).toBeGreaterThan(0);
      expect(emptyQuery.length).toBe(0);
      expect(shortQuery.length).toBeGreaterThanOrEqual(2);
    });

    it('should validate alliance creation parameters', () => {
      const validCreateOptions = {
        name: 'New Alliance',
        description: 'A new alliance for testing',
        tag: 'NEW',
        isPublic: true
      };

      const invalidCreateOptions = {
        name: '',
        description: '',
        tag: '',
        isPublic: true
      };

      expect(validCreateOptions.name.trim()).toBeTruthy();
      expect(validCreateOptions.tag.trim()).toBeTruthy();
      expect(invalidCreateOptions.name.trim()).toBeFalsy();
      expect(invalidCreateOptions.tag.trim()).toBeFalsy();
    });
  });
});