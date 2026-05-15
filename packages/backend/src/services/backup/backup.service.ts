import crypto from 'crypto';
import { PutObjectCommand, GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Types } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

import { redis } from '../../config/redis';
import { Message } from '../../models/Message';
import { AppError } from '../../types/errors';

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

const BUCKET_NAME = process.env.S3_BUCKET_NAME || 'chat-media';
const PBKDF2_ITERATIONS = 100000;
const KEY_LENGTH = 32; // 256 bits
const SALT_LENGTH = 32;
const IV_LENGTH = 12; // 96 bits for GCM
const AUTH_TAG_LENGTH = 16;
const MAX_RETRIES = 3;

interface BackupMetadata {
  backupId: string;
  userId: string;
  s3Key: string;
  createdAt: string;
  messageCount: number;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function deriveKey(password: string, salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH, 'sha256');
}

function encrypt(data: string, password: string): Buffer {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const key = deriveKey(password, salt);
  const iv = crypto.randomBytes(IV_LENGTH);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(data, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Format: salt (32) + iv (12) + authTag (16) + encrypted
  return Buffer.concat([salt, iv, authTag, encrypted]);
}

function decrypt(data: Buffer, password: string): string {
  const salt = data.subarray(0, SALT_LENGTH);
  const iv = data.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
  const authTag = data.subarray(SALT_LENGTH + IV_LENGTH, SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH);
  const encrypted = data.subarray(SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH);

  const key = deriveKey(password, salt);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  return decipher.update(encrypted) + decipher.final('utf8');
}

async function uploadWithRetry(key: string, body: Buffer, attempt = 0): Promise<void> {
  try {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: body,
        ContentType: 'application/octet-stream',
      }),
    );
  } catch (err) {
    if (attempt < MAX_RETRIES - 1) {
      await sleep(Math.pow(2, attempt) * 200);
      return uploadWithRetry(key, body, attempt + 1);
    }
    throw err;
  }
}

async function downloadWithRetry(key: string, attempt = 0): Promise<Buffer> {
  try {
    const response = await s3Client.send(
      new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }),
    );

    const chunks: Buffer[] = [];
    const stream = response.Body as AsyncIterable<Uint8Array>;
    for await (const chunk of stream) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  } catch (err) {
    if (attempt < MAX_RETRIES - 1) {
      await sleep(Math.pow(2, attempt) * 200);
      return downloadWithRetry(key, attempt + 1);
    }
    throw err;
  }
}

export const BackupService = {
  async createBackup(userId: string, password: string): Promise<string> {
    const userObjId = new Types.ObjectId(userId);

    // Fetch all messages for this user
    const messages = await Message.find({
      $or: [{ senderId: userObjId }, { recipientId: userObjId }],
    }).lean();

    const serialized = JSON.stringify(messages, (_key, value) => {
      if (value instanceof Date) return value.toISOString();
      return value;
    });

    const encrypted = encrypt(serialized, password);

    const backupId = uuidv4();
    const s3Key = `backups/${userId}/${backupId}.enc`;

    await uploadWithRetry(s3Key, encrypted);

    const metadata: BackupMetadata = {
      backupId,
      userId,
      s3Key,
      createdAt: new Date().toISOString(),
      messageCount: messages.length,
    };

    // Store metadata in Redis (30-day TTL)
    await redis.setex(`backup:${userId}:${backupId}`, 30 * 24 * 60 * 60, JSON.stringify(metadata));

    return backupId;
  },

  async restoreBackup(userId: string, backupId: string, password: string): Promise<unknown[]> {
    const metaJson = await redis.get(`backup:${userId}:${backupId}`);
    if (!metaJson) {
      throw new AppError('Backup not found', 404, 'BACKUP_NOT_FOUND');
    }

    const metadata = JSON.parse(metaJson) as BackupMetadata;
    if (metadata.userId !== userId) {
      throw new AppError('Unauthorized', 403, 'FORBIDDEN');
    }

    const encrypted = await downloadWithRetry(metadata.s3Key);

    let decrypted: string;
    try {
      decrypted = decrypt(encrypted, password);
    } catch {
      throw new AppError('Invalid password or corrupted backup', 400, 'DECRYPTION_FAILED');
    }

    return JSON.parse(decrypted) as unknown[];
  },
};
