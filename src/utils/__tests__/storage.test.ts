import { describe, it, expect, vi, beforeEach } from 'vitest';
import { StorageManager } from '../storage.js';

// Mock Devvit Context
const mockContext = {
  redis: {
    set: vi.fn(),
    get: vi.fn(),
  },
};

describe('StorageManager', () => {
  let storageManager: StorageManager;

  beforeEach(() => {
    vi.clearAllMocks();
    storageManager = new StorageManager(mockContext as any);
  });

  it('should create a new player with default values', async () => {
    const userId = 'test-user-123';
    const username = 'TestPlayer';

    const player = await storageManager.createNewPlayer(userId, username);

    expect(player.id).toBe(userId);
    expect(player.username).toBe(username);
    expect(player.level).toBe(1);
    expect(player.quantumEnergy).toBe(100);
    expect(player.discoveredSystems).toEqual(['starter-system']);
    expect(player.createdAt).toBeInstanceOf(Date);
    expect(player.lastActive).toBeInstanceOf(Date);
  });

  it('should perform health check successfully', async () => {
    mockContext.redis.get.mockResolvedValue('ok');

    const isHealthy = await storageManager.healthCheck();

    expect(isHealthy).toBe(true);
    expect(mockContext.redis.set).toHaveBeenCalledWith('health:check', 'ok');
    expect(mockContext.redis.get).toHaveBeenCalledWith('health:check');
  });

  it('should handle health check failure', async () => {
    mockContext.redis.get.mockRejectedValue(new Error('Redis connection failed'));

    const isHealthy = await storageManager.healthCheck();

    expect(isHealthy).toBe(false);
  });
});