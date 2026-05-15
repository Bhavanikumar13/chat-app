import { User } from '../../models/User';

const MAX_RETRIES = 3;

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export const NotificationService = {
  async shouldNotify(userId: string, conversationId: string, isMention: boolean): Promise<boolean> {
    const user = await User.findById(userId).lean();
    if (!user) return false;

    const isMuted = user.notificationSettings?.mutedConversations?.includes(conversationId);
    if (isMuted) {
      // Only notify for mentions even when muted
      return isMention;
    }

    return true;
  },

  async sendPushNotification(userId: string, payload: NotificationPayload): Promise<void> {
    const user = await User.findById(userId).lean();
    if (!user || !user.devices || user.devices.length === 0) return;

    const fcmTokens = user.devices.map((d) => d.fcmToken);

    for (const token of fcmTokens) {
      let attempt = 0;
      let success = false;

      while (attempt < MAX_RETRIES && !success) {
        attempt++;
        try {
          // Check if Firebase Admin SDK is configured
          if (!process.env.FIREBASE_PROJECT_ID) {
            console.log(`[Notification] FCM not configured. Would send to token ${token}:`, payload);
            success = true;
            continue;
          }

          // In a real implementation, use firebase-admin to send
          const admin = await import('firebase-admin');
          await admin.default.messaging().send({
            token,
            notification: {
              title: payload.title,
              body: payload.body,
            },
            data: payload.data
              ? Object.fromEntries(
                  Object.entries(payload.data).map(([k, v]) => [k, String(v)]),
                )
              : undefined,
          });
          success = true;
        } catch (err) {
          if (attempt < MAX_RETRIES) {
            const backoffMs = Math.pow(2, attempt) * 100;
            await sleep(backoffMs);
          } else {
            console.error(`[Notification] Failed to send push notification after ${MAX_RETRIES} attempts:`, err);
          }
        }
      }
    }
  },
};
