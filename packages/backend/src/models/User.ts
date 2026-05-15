import { Document, Model, Schema, model } from 'mongoose';

// Sub-document interfaces

export interface IDeviceToken {
  fcmToken: string;
  platform: 'web' | 'android' | 'ios';
  registeredAt: Date;
}

export interface IOAuthProvider {
  provider: 'google';
  providerId: string;
  email: string;
}

export interface IPrivacySettings {
  showLastSeen: boolean;
  showProfilePicture: 'everyone' | 'contacts' | 'nobody';
  showStatus: boolean;
  allowGroupInvites: 'everyone' | 'contacts';
}

export interface INotificationSettings {
  soundEnabled: boolean;
  mutedConversations: string[];
}

// Main User interface

export interface IUser extends Document {
  username: string;
  email?: string;
  phoneNumber?: string;
  passwordHash: string;
  displayName: string;
  bio?: string;
  statusText?: string;
  profilePictureUrl?: string;
  publicKey: string;
  isVerified: boolean;
  isActive: boolean;
  isSuspended: boolean;
  suspendedAt?: Date;
  suspendedReason?: string;
  oauthProviders: IOAuthProvider[];
  privacySettings: IPrivacySettings;
  notificationSettings: INotificationSettings;
  pinnedConversations: string[];
  devices: IDeviceToken[];
  loginAttempts: number;
  lockedUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Sub-document schemas

const DeviceTokenSchema = new Schema<IDeviceToken>(
  {
    fcmToken: { type: String, required: true },
    platform: { type: String, enum: ['web', 'android', 'ios'], required: true },
    registeredAt: { type: Date, required: true, default: () => new Date() },
  },
  { _id: false }
);

const OAuthProviderSchema = new Schema<IOAuthProvider>(
  {
    provider: { type: String, enum: ['google'], required: true },
    providerId: { type: String, required: true },
    email: { type: String, required: true },
  },
  { _id: false }
);

const PrivacySettingsSchema = new Schema<IPrivacySettings>(
  {
    showLastSeen: { type: Boolean, required: true, default: true },
    showProfilePicture: {
      type: String,
      enum: ['everyone', 'contacts', 'nobody'],
      required: true,
      default: 'everyone',
    },
    showStatus: { type: Boolean, required: true, default: true },
    allowGroupInvites: {
      type: String,
      enum: ['everyone', 'contacts'],
      required: true,
      default: 'everyone',
    },
  },
  { _id: false }
);

const NotificationSettingsSchema = new Schema<INotificationSettings>(
  {
    soundEnabled: { type: Boolean, required: true, default: true },
    mutedConversations: { type: [String], required: true, default: [] },
  },
  { _id: false }
);

// Main User schema

const UserSchema = new Schema<IUser>(
  {
    username: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phoneNumber: { type: String, trim: true },
    passwordHash: { type: String, required: true },
    displayName: { type: String, required: true, trim: true },
    bio: { type: String, trim: true },
    statusText: { type: String, trim: true },
    profilePictureUrl: { type: String },
    publicKey: { type: String, required: true },
    isVerified: { type: Boolean, required: true, default: false },
    isActive: { type: Boolean, required: true, default: true },
    isSuspended: { type: Boolean, required: true, default: false },
    suspendedAt: { type: Date },
    suspendedReason: { type: String },
    oauthProviders: { type: [OAuthProviderSchema], required: true, default: [] },
    privacySettings: { type: PrivacySettingsSchema, required: true, default: () => ({}) },
    notificationSettings: { type: NotificationSettingsSchema, required: true, default: () => ({}) },
    pinnedConversations: { type: [String], required: true, default: [] },
    devices: { type: [DeviceTokenSchema], required: true, default: [] },
    loginAttempts: { type: Number, required: true, default: 0 },
    lockedUntil: { type: Date },
  },
  {
    timestamps: true,
  }
);

// Indexes

UserSchema.index({ username: 1 }, { unique: true });
UserSchema.index({ email: 1 }, { unique: true, sparse: true });
UserSchema.index({ phoneNumber: 1 }, { unique: true, sparse: true });
UserSchema.index({ createdAt: 1 });

// Pre-save hook: enforce pinnedConversations max length of 3

UserSchema.pre('save', function (next) {
  if (this.pinnedConversations.length > 3) {
    return next(new Error('Cannot pin more than 3 conversations'));
  }
  next();
});

// Model export

export const User: Model<IUser> = model<IUser>('User', UserSchema);
