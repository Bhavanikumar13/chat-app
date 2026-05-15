export interface PrivacySettings {
  showLastSeen: boolean;
  showProfilePicture: 'everyone' | 'contacts' | 'nobody';
  showStatus: boolean;
  allowGroupInvites: 'everyone' | 'contacts';
}

export interface NotificationSettings {
  soundEnabled: boolean;
  mutedConversations: string[];
}

export interface User {
  _id: string;
  username: string;
  displayName: string;
  profilePictureUrl?: string;
  publicKey: string;
  privacySettings: PrivacySettings;
  notificationSettings: NotificationSettings;
}

export interface Reaction {
  userId: string;
  emoji: string;
}

export interface MediaMetadata {
  fileName: string;
  mimeType: string;
  size: number;
  url: string;
  thumbnailUrl?: string;
  duration?: number;
}

export interface Message {
  _id: string;
  conversationId: string;
  senderId: string;
  type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'gif' | 'voice' | 'system';
  content?: string;
  mediaUrl?: string;
  thumbnailUrl?: string;
  mediaMetadata?: MediaMetadata;
  deliveryStatus: 'sent' | 'delivered' | 'read';
  reactions: Reaction[];
  isDeletedForAll: boolean;
  deletedForUsers: string[];
  replyToMessageId?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  type: 'direct' | 'group';
  name: string;
  avatarUrl?: string;
  lastMessage?: Message;
  unreadCount: number;
  isPinned: boolean;
  isArchived: boolean;
  participantIds: string[];
}

export interface GroupMember {
  userId: string;
  role: 'admin' | 'member';
}

export interface Group {
  _id: string;
  name: string;
  description?: string;
  pictureUrl?: string;
  members: GroupMember[];
}

export interface Call {
  _id: string;
  callerId: string;
  calleeId: string;
  type: 'audio' | 'video';
  status: string;
}

export interface MessagePayload {
  conversationId: string;
  content?: string;
  type: Message['type'];
  mediaUrl?: string;
  replyToMessageId?: string;
  isEncrypted?: boolean;
}
