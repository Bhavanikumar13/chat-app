# Design Document: Real-Time Chat Application

## Overview

The Real-Time Chat Application is a full-stack instant messaging platform built on a React frontend, Node.js/Express backend, Socket.IO for real-time communication, MongoDB for persistence, and WebRTC for peer-to-peer voice/video calls. The system is designed for horizontal scalability, end-to-end encryption, and sub-200ms message delivery under normal network conditions.

The architecture follows a service-oriented decomposition where each major capability (authentication, messaging, media, presence, groups, calls, notifications, admin) is encapsulated in a dedicated service module. Services communicate internally through direct function calls within the monorepo backend and externally through REST APIs and WebSocket events.

---

## Architecture

### High-Level System Diagram

```mermaid
graph TB
    subgraph Clients
        WEB[React Web Client]
        MOB[Mobile Browser Client]
    end

    subgraph Load Balancer
        LB[Nginx / AWS ALB]
    end

    subgraph Backend Instances
        API[Express REST API]
        SOCK[Socket.IO Server]
    end

    subgraph Data Layer
        MONGO[(MongoDB Atlas)]
        REDIS[(Redis - Sessions & Pub/Sub)]
        S3[(Cloud Storage - S3/GCS)]
    end

    subgraph External Services
        FCM[Firebase Cloud Messaging]
        TURN[TURN/STUN Server - Coturn]
        GIF[Giphy API]
        SCAN[Malware Scanner]
        OAUTH[Google OAuth 2.0]
    end

    WEB -->|HTTPS / WSS| LB
    MOB -->|HTTPS / WSS| LB
    LB --> API
    LB --> SOCK
    API --> MONGO
    API --> REDIS
    API --> S3
    SOCK --> REDIS
    SOCK --> MONGO
    API --> FCM
    API --> SCAN
    API --> OAUTH
    WEB -->|WebRTC P2P| MOB
    WEB -->|TURN fallback| TURN
```

### Deployment Model

- **Monorepo** with `packages/backend` and `packages/frontend`
- Backend instances are stateless; session state lives in Redis
- Socket.IO uses Redis Adapter (`@socket.io/redis-adapter`) so any backend instance can deliver events to any connected client
- MongoDB Atlas with replica sets for high availability
- Static frontend assets served via CDN (Cloudfront / Vercel)

---

## Components and Interfaces

### Auth_Service

Handles registration, login, OAuth, JWT issuance, refresh token rotation, OTP generation/verification, and password reset.

**Key interfaces:**
```typescript
interface AuthService {
  register(data: RegisterDTO): Promise<{ userId: string }>
  verifyOTP(userId: string, otp: string): Promise<void>
  login(credentials: LoginDTO): Promise<TokenPair>
  refreshToken(refreshToken: string): Promise<TokenPair>
  logout(userId: string, tokenId: string): Promise<void>
  requestPasswordReset(contact: string): Promise<void>
  resetPassword(token: string, newPassword: string): Promise<void>
  oauthLogin(provider: string, code: string): Promise<TokenPair>
}

interface TokenPair {
  accessToken: string   // JWT, 15-min expiry
  refreshToken: string  // opaque token, 7-day expiry
}
```

**Security decisions:**
- Passwords hashed with `bcrypt` at cost factor 12
- JWTs signed with RS256 (asymmetric) so public key can be shared with other services
- Refresh tokens stored in Redis with TTL; rotation on every use
- Account lockout state stored in Redis (5 failures → 30-min lock)
- OTPs are 6-digit numeric codes, stored as bcrypt hashes in Redis with 10-min TTL

---

### Socket_Service

Manages WebSocket connections via Socket.IO, authenticates connections via JWT middleware, and routes real-time events.

**Connection lifecycle:**
```
Client connects → JWT middleware validates token → socket.join(userId) room
                                                 → socket.join(each conversationId)
                                                 → Presence_Service.markOnline(userId)
Client disconnects → Presence_Service.markOffline(userId)
```

**Event namespaces:**
- `/chat` — messaging events
- `/presence` — online/offline events
- `/call` — WebRTC signaling events
- `/notification` — push notification acknowledgments

---

### Message_Service

Stores, retrieves, and delivers messages. Manages delivery status transitions (Sent → Delivered → Read).

**Key interfaces:**
```typescript
interface MessageService {
  sendMessage(payload: SendMessageDTO): Promise<Message>
  acknowledgeDelivery(messageId: string, userId: string): Promise<void>
  markRead(messageId: string, userId: string): Promise<void>
  deleteMessage(messageId: string, userId: string, scope: 'all' | 'self'): Promise<void>
  addReaction(messageId: string, userId: string, emoji: string): Promise<void>
  removeReaction(messageId: string, userId: string): Promise<void>
  searchMessages(userId: string, query: string): Promise<Message[]>
  getConversationHistory(conversationId: string, cursor?: string): Promise<Message[]>
}
```

---

### Media_Service

Handles file uploads to cloud storage (S3/GCS), thumbnail generation, malware scanning, and metadata serialization.

**Upload flow:**
```
Client → POST /api/media/upload (multipart) → Media_Service
       → validate MIME type and size
       → scan for malware (async, blocks delivery)
       → upload to S3 with unique key
       → generate thumbnail (images/videos via Sharp/FFmpeg)
       → return { url, thumbnailUrl, mimeType, size, fileName }
```

**Size limits enforced:**
| Type | Limit |
|------|-------|
| Images (JPEG, PNG, WebP, GIF) | 16 MB |
| Videos (MP4, MOV) | 100 MB |
| Audio (MP3, AAC, OGG) | 16 MB |
| Documents (PDF, DOCX) | 100 MB |

---

### Presence_Service

Tracks online/offline state and last-seen timestamps. Uses Redis for fast read/write; syncs to MongoDB periodically.

**Key interfaces:**
```typescript
interface PresenceService {
  markOnline(userId: string): Promise<void>
  markOffline(userId: string): Promise<void>
  getPresence(userId: string): Promise<PresenceInfo>
  getBulkPresence(userIds: string[]): Promise<Map<string, PresenceInfo>>
  updateLastSeen(userId: string): Promise<void>  // rate-limited to 1/30s
}

interface PresenceInfo {
  userId: string
  isOnline: boolean
  lastSeen: Date | null  // null if privacy setting hides it
}
```

---

### Group_Service

Manages group creation, membership, admin operations, and group metadata updates.

**Key interfaces:**
```typescript
interface GroupService {
  createGroup(creatorId: string, data: CreateGroupDTO): Promise<Group>
  addMember(adminId: string, groupId: string, userId: string): Promise<void>
  removeMember(adminId: string, groupId: string, userId: string): Promise<void>
  updateGroup(adminId: string, groupId: string, data: UpdateGroupDTO): Promise<Group>
  getGroup(groupId: string): Promise<Group>
  getMembers(groupId: string): Promise<GroupMember[]>
}
```

---

### Encryption_Service

Client-side only. Generates key pairs, encrypts outgoing messages, decrypts incoming messages. The server never sees plaintext.

**Key interfaces (client-side TypeScript):**
```typescript
interface EncryptionService {
  generateKeyPair(): Promise<CryptoKeyPair>
  exportPublicKey(key: CryptoKey): Promise<string>  // base64 SPKI
  encryptMessage(plaintext: string, recipientPublicKey: string): Promise<string>
  decryptMessage(ciphertext: string, privateKey: CryptoKey): Promise<string>
}
```

**Algorithm:** RSA-OAEP with SHA-256 for key exchange; AES-GCM-256 for message encryption (hybrid encryption).

---

### Notification_Service

Sends push notifications via FCM (Firebase Cloud Messaging) for web and mobile. Handles mute preferences and @mention overrides.

**Key interfaces:**
```typescript
interface NotificationService {
  sendPushNotification(userId: string, payload: NotificationPayload): Promise<void>
  registerDevice(userId: string, fcmToken: string): Promise<void>
  unregisterDevice(userId: string, fcmToken: string): Promise<void>
  shouldNotify(userId: string, conversationId: string, isMention: boolean): Promise<boolean>
}
```

---

### Call_Service

Manages WebRTC signaling for voice and video calls. Coordinates ICE candidate exchange and TURN fallback.

**Signaling flow:**
```
Caller → call:invite → Server → call:incoming → Callee
Callee → call:accept → Server → call:accepted → Caller
Caller → webrtc:offer (SDP) → Server → Callee
Callee → webrtc:answer (SDP) → Server → Caller
Both   → webrtc:ice-candidate → Server → Other party
Either → call:end → Server → call:ended → Other party
```

**Key interfaces:**
```typescript
interface CallService {
  initiateCall(callerId: string, calleeId: string, type: 'audio' | 'video'): Promise<string>  // callId
  acceptCall(callId: string, calleeId: string): Promise<void>
  declineCall(callId: string, calleeId: string): Promise<void>
  endCall(callId: string, userId: string): Promise<void>
  relaySignal(callId: string, fromUserId: string, signal: RTCSignal): Promise<void>
  recordCallDuration(callId: string, durationSeconds: number): Promise<void>
}
```

---

### Backup_Service

Encrypts and uploads chat history to cloud storage on schedule or on demand. Handles restore on new device login.

**Key interfaces:**
```typescript
interface BackupService {
  createBackup(userId: string): Promise<string>  // backupId
  restoreBackup(userId: string, backupId: string): Promise<ChatHistory>
  listBackups(userId: string): Promise<BackupMetadata[]>
  scheduleBackup(userId: string, intervalHours: number): Promise<void>
}
```

**Encryption:** AES-256-GCM. Key derived from user's password using PBKDF2 (100,000 iterations, SHA-256).

---

### Admin_Service

Provides administrative APIs for the monitoring dashboard, user management, content moderation, and audit logging.

**Key interfaces:**
```typescript
interface AdminService {
  getDashboardMetrics(): Promise<DashboardMetrics>
  searchUsers(query: string): Promise<UserSummary[]>
  suspendUser(adminId: string, userId: string, reason: string): Promise<void>
  unsuspendUser(adminId: string, userId: string): Promise<void>
  flagMessage(adminId: string, messageId: string, reason: string): Promise<void>
  removeMessage(adminId: string, messageId: string): Promise<void>
  getAuditLogs(filters: AuditLogFilters): Promise<AuditLog[]>
}
```

---

## Data Models

### Users Collection

```typescript
interface User {
  _id: ObjectId
  username: string           // unique, indexed
  email?: string             // unique sparse index
  phoneNumber?: string       // unique sparse index
  passwordHash: string       // bcrypt, cost 12
  displayName: string
  bio?: string
  statusText?: string
  profilePictureUrl?: string
  publicKey: string          // base64 SPKI for E2EE
  isVerified: boolean
  isActive: boolean
  isSuspended: boolean
  suspendedAt?: Date
  suspendedReason?: string
  oauthProviders: OAuthProvider[]
  privacySettings: {
    showLastSeen: boolean
    showProfilePicture: 'everyone' | 'contacts' | 'nobody'
    showStatus: boolean
    allowGroupInvites: 'everyone' | 'contacts'
  }
  notificationSettings: {
    soundEnabled: boolean
    mutedConversations: string[]  // conversationIds
  }
  pinnedConversations: string[]   // max 3, conversationIds
  devices: DeviceToken[]
  loginAttempts: number
  lockedUntil?: Date
  createdAt: Date
  updatedAt: Date
}

interface DeviceToken {
  fcmToken: string
  platform: 'web' | 'android' | 'ios'
  registeredAt: Date
}

interface OAuthProvider {
  provider: 'google'
  providerId: string
  email: string
}
```

**Indexes:** `username` (unique), `email` (unique sparse), `phoneNumber` (unique sparse), `createdAt`

---

### Messages Collection

```typescript
interface Message {
  _id: ObjectId
  conversationId: string     // userId:userId (sorted) or groupId
  senderId: ObjectId
  recipientId?: ObjectId     // null for group messages
  groupId?: ObjectId         // null for direct messages
  type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'gif' | 'voice' | 'system'
  content?: string           // plaintext or ciphertext (E2EE)
  isEncrypted: boolean
  mediaUrl?: string
  thumbnailUrl?: string
  mediaMetadata?: MediaMetadata
  deliveryStatus: 'sent' | 'delivered' | 'read'
  reactions: Reaction[]
  isDeletedForAll: boolean
  deletedForUsers: ObjectId[]  // users who deleted for themselves
  replyToMessageId?: ObjectId
  editedAt?: Date
  createdAt: Date
  updatedAt: Date
}

interface Reaction {
  userId: ObjectId
  emoji: string
  createdAt: Date
}

interface MediaMetadata {
  fileName: string
  mimeType: string
  size: number               // bytes
  url: string
  thumbnailUrl?: string
  duration?: number          // seconds, for audio/video
}
```

**Indexes:** `conversationId + createdAt` (compound), `senderId`, `groupId`, `createdAt` (TTL for stories)

---

### Groups Collection

```typescript
interface Group {
  _id: ObjectId
  name: string
  description?: string
  pictureUrl?: string
  createdBy: ObjectId
  members: GroupMember[]
  maxMembers: number         // 1000
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

interface GroupMember {
  userId: ObjectId
  role: 'admin' | 'member'
  joinedAt: Date
  addedBy: ObjectId
}
```

**Indexes:** `members.userId`, `createdBy`, `name` (text index for search)

---

### Sessions Collection (Redis + MongoDB)

```typescript
interface Session {
  _id: string                // refreshToken (opaque UUID)
  userId: ObjectId
  deviceInfo: string
  ipAddress: string
  isActive: boolean
  expiresAt: Date
  createdAt: Date
}
```

Redis key: `session:{refreshToken}` → JSON, TTL 7 days
Redis key: `user:sessions:{userId}` → Set of active session IDs (max 5)

---

### Stories Collection

```typescript
interface Story {
  _id: ObjectId
  authorId: ObjectId
  type: 'image' | 'video' | 'text'
  mediaUrl?: string
  caption?: string
  backgroundColor?: string   // for text stories
  viewers: StoryView[]
  isExpired: boolean
  expiresAt: Date            // createdAt + 24h
  createdAt: Date
}

interface StoryView {
  userId: ObjectId
  viewedAt: Date
}
```

**Indexes:** `authorId`, `expiresAt` (TTL index for auto-expiry)

---

### Notifications Collection

```typescript
interface Notification {
  _id: ObjectId
  userId: ObjectId
  type: 'message' | 'mention' | 'call' | 'group_invite' | 'system'
  title: string
  body: string
  data: Record<string, unknown>
  isRead: boolean
  deliveredAt?: Date
  createdAt: Date
}
```

---

### AuditLogs Collection

```typescript
interface AuditLog {
  _id: ObjectId
  adminId: ObjectId
  action: string             // 'suspend_user' | 'remove_message' | 'flag_message' | etc.
  targetType: 'user' | 'message' | 'group'
  targetId: ObjectId
  details: Record<string, unknown>
  ipAddress: string
  createdAt: Date            // TTL index: 90 days
}
```

---

### Calls Collection

```typescript
interface Call {
  _id: ObjectId
  callerId: ObjectId
  calleeId: ObjectId
  type: 'audio' | 'video'
  status: 'ringing' | 'active' | 'ended' | 'declined' | 'missed'
  startedAt?: Date
  endedAt?: Date
  durationSeconds?: number
  mediaTypes?: ('audio' | 'video')[]
  usedTurnRelay: boolean
  createdAt: Date
}
```

---

## API Endpoints

### Authentication

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | None | Register new user |
| POST | `/api/auth/verify-otp` | None | Verify OTP and activate account |
| POST | `/api/auth/login` | None | Login with credentials |
| POST | `/api/auth/refresh` | None | Refresh access token |
| POST | `/api/auth/logout` | JWT | Logout and invalidate tokens |
| POST | `/api/auth/forgot-password` | None | Request password reset OTP |
| POST | `/api/auth/reset-password` | None | Reset password with OTP |
| GET | `/api/auth/oauth/google` | None | Initiate Google OAuth flow |
| GET | `/api/auth/oauth/google/callback` | None | Google OAuth callback |

### Users

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/users/me` | JWT | Get own profile |
| PATCH | `/api/users/me` | JWT | Update profile |
| POST | `/api/users/me/avatar` | JWT | Upload profile picture |
| PATCH | `/api/users/me/settings` | JWT | Update notification/privacy settings |
| GET | `/api/users/search?q=` | JWT | Search users |
| GET | `/api/users/:userId` | JWT | Get user profile |
| POST | `/api/users/me/devices` | JWT | Register FCM device token |
| DELETE | `/api/users/me/devices/:token` | JWT | Unregister device token |

### Messages

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/conversations` | JWT | List conversations |
| GET | `/api/conversations/:conversationId/messages` | JWT | Get message history (paginated) |
| POST | `/api/conversations/:conversationId/messages` | JWT | Send message (REST fallback) |
| DELETE | `/api/messages/:messageId` | JWT | Delete message |
| POST | `/api/messages/:messageId/reactions` | JWT | Add reaction |
| DELETE | `/api/messages/:messageId/reactions` | JWT | Remove reaction |
| GET | `/api/messages/search?q=` | JWT | Search message history |
| PATCH | `/api/conversations/:conversationId/pin` | JWT | Pin/unpin conversation |
| PATCH | `/api/conversations/:conversationId/archive` | JWT | Archive/unarchive conversation |

### Groups

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/groups` | JWT | Create group |
| GET | `/api/groups/:groupId` | JWT | Get group details |
| PATCH | `/api/groups/:groupId` | JWT (admin) | Update group name/picture |
| POST | `/api/groups/:groupId/members` | JWT (admin) | Add member |
| DELETE | `/api/groups/:groupId/members/:userId` | JWT (admin) | Remove member |
| DELETE | `/api/groups/:groupId/leave` | JWT | Leave group |

### Media

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/media/upload` | JWT | Upload media file |
| GET | `/api/media/:mediaId` | JWT | Get media metadata |

### Stories

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/stories` | JWT | Post a story |
| GET | `/api/stories` | JWT | Get stories from contacts |
| GET | `/api/stories/:storyId/viewers` | JWT | Get story viewers |
| DELETE | `/api/stories/:storyId` | JWT | Delete own story |
| POST | `/api/stories/:storyId/view` | JWT | Record story view |

### Calls

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/calls/history` | JWT | Get call history |
| GET | `/api/calls/turn-credentials` | JWT | Get TURN server credentials |

### Admin

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/admin/dashboard` | JWT (admin) | Get dashboard metrics |
| GET | `/api/admin/users/search?q=` | JWT (admin) | Search users |
| POST | `/api/admin/users/:userId/suspend` | JWT (admin) | Suspend user |
| DELETE | `/api/admin/users/:userId/suspend` | JWT (admin) | Unsuspend user |
| POST | `/api/admin/messages/:messageId/flag` | JWT (admin) | Flag message |
| DELETE | `/api/admin/messages/:messageId` | JWT (admin) | Remove message |
| GET | `/api/admin/audit-logs` | JWT (admin) | Get audit logs |

---

## WebSocket Event Definitions

### Client → Server Events

| Event | Namespace | Payload | Description |
|-------|-----------|---------|-------------|
| `message:send` | `/chat` | `{ conversationId, content, type, mediaUrl?, replyToId? }` | Send a message |
| `message:delivered` | `/chat` | `{ messageId }` | Acknowledge message delivery |
| `message:read` | `/chat` | `{ messageId, conversationId }` | Mark message as read |
| `typing:start` | `/chat` | `{ conversationId }` | User started typing |
| `typing:stop` | `/chat` | `{ conversationId }` | User stopped typing |
| `call:invite` | `/call` | `{ calleeId, type: 'audio'|'video' }` | Initiate call |
| `call:accept` | `/call` | `{ callId }` | Accept incoming call |
| `call:decline` | `/call` | `{ callId }` | Decline incoming call |
| `call:end` | `/call` | `{ callId }` | End active call |
| `webrtc:offer` | `/call` | `{ callId, sdp }` | Send SDP offer |
| `webrtc:answer` | `/call` | `{ callId, sdp }` | Send SDP answer |
| `webrtc:ice-candidate` | `/call` | `{ callId, candidate }` | Send ICE candidate |
| `call:media-toggle` | `/call` | `{ callId, track: 'audio'|'video', enabled }` | Toggle media track |

### Server → Client Events

| Event | Namespace | Payload | Description |
|-------|-----------|---------|-------------|
| `message:new` | `/chat` | `Message` | New message received |
| `message:delivered` | `/chat` | `{ messageId, deliveredAt }` | Message delivered to recipient |
| `message:read` | `/chat` | `{ messageId, readAt }` | Message read by recipient |
| `message:deleted` | `/chat` | `{ messageId, scope }` | Message deleted |
| `message:reaction` | `/chat` | `{ messageId, reactions }` | Reaction added/removed |
| `typing:start` | `/chat` | `{ conversationId, userId }` | Contact started typing |
| `typing:stop` | `/chat` | `{ conversationId, userId }` | Contact stopped typing |
| `presence:online` | `/presence` | `{ userId }` | Contact came online |
| `presence:offline` | `/presence` | `{ userId, lastSeen }` | Contact went offline |
| `group:member-added` | `/chat` | `{ groupId, userId, addedBy }` | Member added to group |
| `group:member-removed` | `/chat` | `{ groupId, userId }` | Member removed from group |
| `group:updated` | `/chat` | `{ groupId, name?, pictureUrl? }` | Group metadata updated |
| `call:incoming` | `/call` | `{ callId, callerId, type }` | Incoming call |
| `call:accepted` | `/call` | `{ callId }` | Call accepted |
| `call:declined` | `/call` | `{ callId }` | Call declined |
| `call:ended` | `/call` | `{ callId, duration }` | Call ended |
| `call:missed` | `/call` | `{ callId }` | Call missed (30s timeout) |
| `webrtc:offer` | `/call` | `{ callId, sdp }` | SDP offer from peer |
| `webrtc:answer` | `/call` | `{ callId, sdp }` | SDP answer from peer |
| `webrtc:ice-candidate` | `/call` | `{ callId, candidate }` | ICE candidate from peer |
| `call:media-toggle` | `/call` | `{ callId, userId, track, enabled }` | Peer toggled media |
| `sync:message` | `/chat` | `Message` | Multi-device message sync |
| `sync:read-status` | `/chat` | `{ messageId, status }` | Multi-device read status sync |

---

## WebRTC Signaling Flow

```mermaid
sequenceDiagram
    participant Caller
    participant Server
    participant Callee

    Caller->>Server: call:invite { calleeId, type }
    Server->>Callee: call:incoming { callId, callerId, type }
    Note over Server: Start 30s timeout timer

    alt Callee accepts
        Callee->>Server: call:accept { callId }
        Server->>Caller: call:accepted { callId }

        Caller->>Server: webrtc:offer { callId, sdp }
        Server->>Callee: webrtc:offer { callId, sdp }

        Callee->>Server: webrtc:answer { callId, sdp }
        Server->>Caller: webrtc:answer { callId, sdp }

        loop ICE Candidate Exchange
            Caller->>Server: webrtc:ice-candidate
            Server->>Callee: webrtc:ice-candidate
            Callee->>Server: webrtc:ice-candidate
            Server->>Caller: webrtc:ice-candidate
        end

        Note over Caller,Callee: P2P connection established (or TURN fallback)

        alt Either party ends call
            Caller->>Server: call:end { callId }
            Server->>Callee: call:ended { callId, duration }
        end

    else Callee declines
        Callee->>Server: call:decline { callId }
        Server->>Caller: call:declined { callId }

    else 30s timeout
        Server->>Caller: call:missed { callId }
        Server->>Callee: call:missed { callId }
    end
```

### TURN Fallback Strategy

1. ICE gathering uses STUN first (free, Google STUN servers)
2. If STUN fails (symmetric NAT), ICE falls back to TURN credentials
3. TURN credentials are short-lived (24h), fetched from `/api/calls/turn-credentials`
4. Coturn server deployed alongside backend; credentials generated with HMAC-SHA1

---

## Security Architecture

### Authentication Flow

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Redis
    participant MongoDB

    Client->>API: POST /auth/login { email, password }
    API->>MongoDB: Find user by email
    API->>API: bcrypt.compare(password, hash)
    API->>Redis: Store refresh token (TTL 7d)
    API->>Redis: Add to user:sessions:{userId} set
    API-->>Client: { accessToken (JWT 15m), refreshToken }

    Note over Client: Subsequent requests
    Client->>API: GET /api/... Authorization: Bearer {accessToken}
    API->>API: Verify JWT signature (RS256)
    API-->>Client: Response

    Note over Client: Token refresh
    Client->>API: POST /auth/refresh { refreshToken }
    API->>Redis: Validate refresh token exists
    API->>Redis: Delete old token (rotation)
    API->>Redis: Store new refresh token
    API-->>Client: { accessToken, refreshToken }
```

### Rate Limiting

- Implemented via `express-rate-limit` + Redis store
- Authenticated: 100 req/min per `userId` (from JWT)
- Unauthenticated: 20 req/min per IP
- Message spam: 50 messages/min per user → 5-min suspension
- Login attempts: 5 failures in 15 min → 30-min account lock

### Input Validation and Sanitization

- All request bodies validated with `zod` schemas
- Text content sanitized with `DOMPurify` (server-side via `jsdom`) before persistence
- File uploads validated by MIME type (magic bytes, not just extension) using `file-type` library
- MongoDB queries use parameterized operations (Mongoose); no string interpolation in queries

### HTTPS and Transport Security

- All HTTP redirected to HTTPS at Nginx level
- WebSocket connections use WSS (TLS)
- HSTS header enforced: `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- CORS configured to allow only known frontend origins

### End-to-End Encryption

- Key generation: Web Crypto API (`RSA-OAEP`, 2048-bit) on client
- Message encryption: Hybrid — AES-GCM-256 session key encrypted with recipient's RSA public key
- Private keys stored in IndexedDB, encrypted with user's PIN/password
- Server stores only ciphertext; cannot decrypt messages
- Public keys stored in MongoDB `users.publicKey` field, served over HTTPS

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Message Serialization Round-Trip

*For any* valid `Message` object, serializing it to JSON and then deserializing the result SHALL produce an object that is deeply equal to the original.

**Validates: Requirements 27.4**

---

### Property 2: Media Metadata Serialization Round-Trip

*For any* valid `MediaMetadata` object (containing fileName, mimeType, size, url, thumbnailUrl), serializing it to JSON and then deserializing the result SHALL produce an object that is deeply equal to the original.

**Validates: Requirements 27.6**

---

### Property 3: Password Storage Invariant

*For any* user registration with a valid password, the stored credential SHALL be a bcrypt hash (identifiable by the `$2b$` prefix and cost factor ≥ 12) and SHALL NOT equal the plaintext password.

**Validates: Requirements 1.6**

---

### Property 4: Duplicate Registration Rejection

*For any* two registration attempts using the same email address or phone number, the second attempt SHALL be rejected with a duplicate-account error regardless of the other fields provided.

**Validates: Requirements 1.4**

---

### Property 5: Input Validation Rejection

*For any* registration payload with a password shorter than 8 characters or with missing required fields, the Auth_Service SHALL reject the request and return a validation error identifying each invalid field.

**Validates: Requirements 1.5, 3.4**

---

### Property 6: Token Invalidation After Logout

*For any* valid session (accessToken + refreshToken), after the user logs out, submitting either token SHALL result in a rejection (401 for accessToken, error for refreshToken).

**Validates: Requirements 2.4**

---

### Property 7: Refresh Token Rotation

*For any* valid refresh token, using it to obtain a new access token SHALL invalidate the original refresh token so that a second use of the same refresh token is rejected.

**Validates: Requirements 2.2**

---

### Property 8: Profile Update Round-Trip

*For any* valid profile update payload (displayName, bio, statusText), submitting the update and then retrieving the profile SHALL return values equal to those submitted.

**Validates: Requirements 4.1, 4.5**

---

### Property 9: Search Excludes Blocked Users

*For any* search query, the results SHALL NOT contain any user who has blocked the searching user.

**Validates: Requirements 5.2**

---

### Property 10: Private Profile Phone Number Omission

*For any* user with `showLastSeen: false` in privacy settings, any presence query by another user SHALL return `lastSeen: null`.

**Validates: Requirements 5.3, 9.3**

---

### Property 11: Message Delivery Status Monotonicity

*For any* message, the delivery status SHALL only transition forward: `sent` → `delivered` → `read`. A status SHALL never regress to a previous state.

**Validates: Requirements 6.2, 6.3, 6.4**

---

### Property 12: Message Length Enforcement

*For any* text message with content exceeding 4,096 characters, the Message_Service SHALL reject the message with a validation error.

**Validates: Requirements 6.7**

---

### Property 13: Group Admin Permission Enforcement

*For any* group operation that adds or removes members, if the requesting user is not an admin of that group, the Group_Service SHALL reject the operation with a permission-denied error.

**Validates: Requirements 7.6**

---

### Property 14: Group Capacity Enforcement

*For any* group, the number of members SHALL never exceed 1,000. Any add-member operation that would exceed this limit SHALL be rejected.

**Validates: Requirements 7.5**

---

### Property 15: E2EE Encrypt-Decrypt Round-Trip

*For any* plaintext message string and any valid RSA key pair, encrypting the message with the public key and then decrypting the result with the corresponding private key SHALL produce a string equal to the original plaintext.

**Validates: Requirements 18.2, 18.3**

---

### Property 16: E2EE Ciphertext Opacity

*For any* E2EE-encrypted message stored in the database, the stored `content` field SHALL NOT equal the original plaintext (i.e., the server stores only ciphertext).

**Validates: Requirements 18.4**

---

### Property 17: Unique Key Pair Per User

*For any* two distinct users, their generated public keys SHALL be different.

**Validates: Requirements 18.1**

---

### Property 18: Session Limit Enforcement

*For any* user who already has 5 active sessions, attempting to create a 6th session SHALL be rejected.

**Validates: Requirements 19.4**

---

### Property 19: Pinned Conversation Limit

*For any* user who already has 3 pinned conversations, attempting to pin a 4th SHALL be rejected.

**Validates: Requirements 22.2**

---

### Property 20: Notification Mute Suppression with Mention Override

*For any* muted conversation, the Notification_Service SHALL suppress push notifications for regular messages but SHALL send a notification when the user is directly @mentioned.

**Validates: Requirements 15.2, 15.3**

---

### Property 21: Admin Action Audit Log Completeness

*For any* administrative action (suspend, flag, remove), the AuditLog collection SHALL contain exactly one log entry recording the admin's identity, the action type, the target, and a timestamp.

**Validates: Requirements 25.5**

---

### Property 22: Admin Suspension Invalidates All Sessions

*For any* user with N active sessions, when an admin suspends that user, all N sessions SHALL be invalidated and subsequent login attempts SHALL be rejected.

**Validates: Requirements 25.3**

---

### Property 23: Media Size Limit Enforcement

*For any* file upload, if the file size exceeds the per-type limit (images: 16 MB, videos: 100 MB, audio: 16 MB, documents: 100 MB), the Media_Service SHALL reject the upload with a descriptive error.

**Validates: Requirements 10.2, 10.3**

---

### Property 24: Message Deletion Scope

*For any* message deleted within 60 minutes of sending, the deletion SHALL be visible to all conversation participants. For any message deleted after 60 minutes, the deletion SHALL only affect the requesting user's view.

**Validates: Requirements 14.1, 14.3, 14.4**

---

### Property 25: Backup Encryption

*For any* chat backup, the backup archive SHALL be encrypted with AES-256 before upload, and decrypting the archive with the correct key SHALL produce chat history equivalent to the original.

**Validates: Requirements 21.3, 21.2**

---

### Property 26: Rate Limiting Enforcement

*For any* authenticated user who sends more than 100 API requests within a 60-second window, all requests beyond the 100th SHALL receive a 429 Too Many Requests response.

**Validates: Requirements 24.3**

---

### Property 27: Input Sanitization

*For any* text input containing HTML script tags or SQL injection patterns, the sanitized output stored in the database SHALL not contain executable script content.

**Validates: Requirements 24.4**

---

### Property 28: Schema Validation Rejection

*For any* incoming API payload that does not conform to the defined request schema (missing required fields, wrong types, extra unexpected fields), the Server SHALL respond with 400 Bad Request.

**Validates: Requirements 24.1, 27.3**

---

### Property 29: Presence Last-Seen Rate Limiting

*For any* active user session, the last-seen timestamp in the database SHALL be updated at most once every 30 seconds regardless of how many events occur.

**Validates: Requirements 9.4**

---

### Property 30: Story Ownership Deletion

*For any* story, only the author of that story SHALL be permitted to delete it before expiry. Deletion attempts by other users SHALL be rejected with a permission-denied error.

**Validates: Requirements 20.4**

---

## Error Handling

### Error Response Format

All API errors follow a consistent JSON structure:

```typescript
interface ErrorResponse {
  error: {
    code: string        // machine-readable code, e.g. "DUPLICATE_ACCOUNT"
    message: string     // human-readable description
    fields?: Record<string, string>  // field-level validation errors
    retryAfter?: number // seconds, for 429 responses
  }
}
```

### HTTP Status Code Mapping

| Scenario | Status | Code |
|----------|--------|------|
| Validation failure | 400 | `VALIDATION_ERROR` |
| Invalid/expired JWT | 401 | `UNAUTHORIZED` |
| Insufficient permissions | 403 | `FORBIDDEN` |
| Resource not found | 404 | `NOT_FOUND` |
| Duplicate resource | 409 | `DUPLICATE_ACCOUNT` / `DUPLICATE_RESOURCE` |
| Rate limit exceeded | 429 | `RATE_LIMIT_EXCEEDED` |
| Server error | 500 | `INTERNAL_ERROR` |
| Service unavailable | 503 | `SERVICE_UNAVAILABLE` |

### Retry Logic

- **Client-side message retry:** Up to 3 attempts with exponential backoff (1s, 2s, 4s) on network failure
- **Notification retry:** Up to 3 attempts with exponential backoff on FCM delivery failure
- **Backup retry:** Up to 3 attempts with exponential backoff on upload failure
- **OTP expiry:** 10 minutes for registration OTP, 15 minutes for password reset OTP

### Offline Message Queuing

Messages sent to offline users are stored in MongoDB with `deliveryStatus: 'sent'`. On reconnect, the Socket_Service queries for undelivered messages and pushes them to the client within 5 seconds.

### WebRTC Error Handling

- ICE connection failure → attempt TURN relay automatically
- TURN relay failure → emit `call:failed` event to both parties
- Call timeout (30s no answer) → emit `call:missed` to both parties, clean up call record

---

## Testing Strategy

### Dual Testing Approach

The testing strategy combines **unit/property-based tests** for pure logic and **integration tests** for infrastructure-dependent behavior.

### Property-Based Testing

Property-based tests are appropriate for this feature because the core services (message serialization, encryption, validation, access control) are pure functions with well-defined input/output behavior and universal properties that hold across a wide input space.

**Library:** `fast-check` (TypeScript/JavaScript)

**Configuration:** Minimum 100 iterations per property test.

**Tag format:** `// Feature: real-time-chat-app, Property N: <property_text>`

Each correctness property defined in this document maps to exactly one property-based test. The tests are co-located with the service they test.

**Key property test areas:**
- Message serialization round-trips (Properties 1, 2)
- Auth validation and security invariants (Properties 3–7)
- Access control enforcement (Properties 9, 13, 14, 19, 30)
- E2EE encrypt/decrypt round-trip (Properties 15, 16, 17)
- Delivery status monotonicity (Property 11)
- Rate limiting and capacity constraints (Properties 12, 18, 19, 23, 26)

### Unit Tests

Unit tests cover specific examples, edge cases, and error conditions not suited to property testing:

- OAuth login flow (mocked provider)
- Typing indicator state machine
- GIF search integration (mocked Giphy API)
- Voice message duration limit
- Dark mode theme persistence
- TURN credential generation

**Library:** `Jest` + `@testing-library/react` (frontend)

### Integration Tests

Integration tests verify infrastructure wiring and timing-dependent behavior:

- Socket.IO message delivery end-to-end
- Presence broadcast on connect/disconnect
- Push notification delivery via FCM (mocked)
- Multi-device message synchronization
- WebRTC signaling relay
- MongoDB persistence within 500ms
- Story auto-expiry (mocked time)

**Library:** `Jest` + `supertest` (REST) + `socket.io-client` (WebSocket)

### Test Structure

```
packages/backend/
  src/
    services/
      auth/
        auth.service.ts
        auth.service.test.ts        # unit + property tests
      message/
        message.service.ts
        message.service.test.ts     # unit + property tests
      media/
        media.service.ts
        media.service.test.ts
      encryption/
        encryption.service.ts
        encryption.service.test.ts  # property tests (round-trip)
    routes/
      __tests__/
        auth.routes.test.ts         # integration tests
        messages.routes.test.ts
  jest.config.ts

packages/frontend/
  src/
    components/
      __tests__/
    services/
      encryption/
        encryption.service.test.ts  # property tests
```
