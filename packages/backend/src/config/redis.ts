import Redis from 'ioredis';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

/**
 * Creates a new ioredis client instance with standard connection event logging.
 * Use this factory when you need a separate connection (e.g. Socket.IO adapter
 * requires two independent clients: one for publishing, one for subscribing).
 */
export function createRedisClient(): Redis {
  const client = new Redis(REDIS_URL, {
    // Prevent ioredis from throwing unhandled rejections on connection failure
    lazyConnect: false,
    enableReadyCheck: true,
  });

  client.on('connect', () => {
    console.log('[Redis] Connecting...');
  });

  client.on('ready', () => {
    console.log('[Redis] Connection ready');
  });

  client.on('error', (err: Error) => {
    console.error('[Redis] Connection error:', err.message);
  });

  client.on('close', () => {
    console.log('[Redis] Connection closed');
  });

  client.on('reconnecting', (delay: number) => {
    console.log(`[Redis] Reconnecting in ${delay}ms...`);
  });

  return client;
}

/**
 * Shared Redis client instance.
 * Used by the rate limiter and session store.
 * For the Socket.IO adapter, use createRedisClient() to get a dedicated connection.
 */
export const redis = createRedisClient();
