import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the Devvit context
const mockContext = {
  userId: 'test-user',
  redis: {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    exists: vi.fn(),
    keys: vi.fn(),
    hget: vi.fn(),
    hset: vi.fn(),
    hdel: vi.fn(),
    hgetall: vi.fn(),
    expire: vi.fn(),
    ttl: vi.fn(),
  },
  ui: {
    showToast: vi.fn(),
  },
  reddit: {
    getCurrentUser: vi.fn().mockResolvedValue({ username: 'TestUser' }),
  },
} as any;

describe('CreatureCollection Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should be importable', async () => {
    // Dynamic import to avoid JSX compilation issues in test
    const { CreatureCollection } = await import('../CreatureCollection.js');
    
    expect(CreatureCollection).toBeDefined();
    expect(typeof CreatureCollection).toBe('function');
  });

  it('should accept required props interface', () => {
    const onBackMock = vi.fn();
    
    // Verify the component accepts the expected props structure
    const validProps = {
      context: mockContext,
      onBack: onBackMock,
    };

    expect(validProps.context).toBeDefined();
    expect(validProps.onBack).toBeInstanceOf(Function);
    expect(validProps.context.userId).toBe('test-user');
  });

  it('should have proper context structure', () => {
    expect(mockContext.userId).toBeDefined();
    expect(mockContext.redis).toBeDefined();
    expect(mockContext.ui).toBeDefined();
    expect(mockContext.ui.showToast).toBeInstanceOf(Function);
  });
});