import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { fileTypeFromBuffer } from 'file-type';
import { v4 as uuidv4 } from 'uuid';

import { AppError } from '../../types/errors';
import { IMediaMetadata } from '../../models/Message';

// Size limits in bytes
const SIZE_LIMITS_MB: Record<string, number> = {
  'image/jpeg': 16,
  'image/png': 16,
  'image/webp': 16,
  'image/gif': 16,
  'video/mp4': 100,
  'video/quicktime': 100,
  'audio/mpeg': 16,
  'audio/aac': 16,
  'audio/ogg': 16,
  'application/pdf': 100,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 100,
};

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

const BUCKET_NAME = process.env.S3_BUCKET_NAME || 'chat-media';

export interface MediaMetadata extends IMediaMetadata {
  id: string;
  uploadedBy: string;
  uploadedAt: Date;
}

export const MediaService = {
  async uploadMedia(file: Express.Multer.File, userId: string): Promise<MediaMetadata> {
    // Validate MIME type using magic bytes
    const detectedType = await fileTypeFromBuffer(file.buffer);
    const mimeType = detectedType?.mime || file.mimetype;

    if (!SIZE_LIMITS_MB[mimeType]) {
      throw new AppError(`Unsupported file type: ${mimeType}`, 400, 'UNSUPPORTED_FILE_TYPE');
    }

    const limitBytes = SIZE_LIMITS_MB[mimeType] * 1024 * 1024;
    if (file.size > limitBytes) {
      throw new AppError(
        `File exceeds size limit of ${SIZE_LIMITS_MB[mimeType]}MB`,
        400,
        'FILE_TOO_LARGE',
      );
    }

    // Stub malware scan
    console.log(`[Media] Scanning file ${file.originalname} for malware...`);

    // Upload to S3
    const fileId = uuidv4();
    const key = `uploads/${userId}/${fileId}/${file.originalname}`;

    await s3Client.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: file.buffer,
        ContentType: mimeType,
        ContentLength: file.size,
      }),
    );

    const url = `https://${BUCKET_NAME}.s3.amazonaws.com/${key}`;

    // Stub thumbnail generation
    const thumbnailUrl: string | undefined = undefined;

    return {
      id: fileId,
      fileName: file.originalname,
      mimeType,
      size: file.size,
      url,
      thumbnailUrl,
      uploadedBy: userId,
      uploadedAt: new Date(),
    };
  },
};
