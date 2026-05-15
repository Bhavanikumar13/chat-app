import { Types } from 'mongoose';
import { Namespace, Socket } from 'socket.io';

import { Message } from '../models/Message';
import { MessageService } from '../services/message/message.service';

export function registerOfflineHandlers(namespace: Namespace, socket: Socket, userId: string): void {
  // On connect, deliver any undelivered messages
  void (async () => {
    try {
      const userObjId = new Types.ObjectId(userId);

      const undelivered = await Message.find({
        recipientId: userObjId,
        deliveryStatus: 'sent',
        isDeletedForAll: false,
      }).lean();

      for (const message of undelivered) {
        socket.emit('message:new', message);
        await MessageService.acknowledgeDelivery(
          (message._id as { toString(): string }).toString(),
          userId,
        );
      }
    } catch (err) {
      console.error('[OfflineHandler] Error delivering offline messages:', err);
    }
  })();
}
