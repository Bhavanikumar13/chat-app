import { z } from 'zod';

import { AppError } from '../types/errors';

export const MediaMetadataSchema = z.object({
  id: z.string().optional(),
  fileName: z.string(),
  mimeType: z.string(),
  size: z.number(),
  url: z.string(),
  thumbnailUrl: z.string().optional(),
  duration: z.number().optional(),
  uploadedBy: z.string().optional(),
  uploadedAt: z.union([z.date(), z.string()])
    .transform((v) => (typeof v === 'string' ? new Date(v) : v))
    .optional(),
});

export type MediaMetadataDTO = z.infer<typeof MediaMetadataSchema>;

export function serializeMediaMetadata(meta: unknown): string {
  return JSON.stringify(meta, (_key, value) => {
    if (value instanceof Date) {
      return value.toISOString();
    }
    return value;
  });
}

export function deserializeMediaMetadata(json: string): MediaMetadataDTO {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new AppError('Invalid JSON', 400, 'DESERIALIZATION_ERROR');
  }

  const result = MediaMetadataSchema.safeParse(parsed);
  if (!result.success) {
    throw new AppError('Invalid media metadata format', 400, 'DESERIALIZATION_ERROR');
  }

  return result.data;
}
