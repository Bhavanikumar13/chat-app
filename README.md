# 💬 Real-Time Chat Application

A full-stack, production-grade instant messaging platform inspired by WhatsApp and Telegram. Built with React, Node.js/Express, Socket.IO, MongoDB, Redis, and WebRTC — supporting real-time messaging, voice/video calls, end-to-end encryption, group chats, media sharing, and an admin dashboard.

---

## 📋 Table of Contents

- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [System Architecture](#-system-architecture)
- [Database Schema](#-database-schema)
- [Authentication Flow](#-authentication-flow)
- [WebRTC Signaling Flow](#-webrtc-signaling-flow)
- [API Reference](#-api-reference)
- [WebSocket Events](#-websocket-events)
- [Security](#-security)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Running on Mobile](#-running-on-mobile)
- [Environment Variables](#-environment-variables)
- [Available Scripts](#-available-scripts)
- [Requirements Summary](#-requirements-summary)

---

## ✨ Features

| Category | Features |
|----------|----------|
| **Messaging** | One-to-one chat, Group chat (up to 1,000 members), Typing indicators, Delivery receipts (✓ ✓✓ 🔵✓✓), Read receipts, Message reactions, Reply-to, Delete for everyone |
| **Media** | Images, Videos, Documents, Voice messages (5-min max), GIFs, Emoji picker, Thumbnail previews, Malware scanning |
| **Calls** | WebRTC voice calls, WebRTC video calls, TURN relay fallback, 30s timeout, Call duration tracking |
| **Security** | End-to-end encryption (RSA-OAEP + AES-GCM-256), JWT RS256 auth, bcrypt passwords (cost 12), Rate limiting, Input sanitization, HTTPS/HSTS |
| **Presence** | Online/offline status, Last seen (with privacy controls), Real-time broadcast |
| **Notifications** | FCM push notifications, @mention alerts, Per-conversation mute, Sound settings |
| **Organization** | Pin chats (max 3), Archive chats, Full-text message search, Dark mode |
| **Stories** | 24-hour media/text stories, View tracking, Auto-expiry |
| **Backup** | AES-256-GCM encrypted cloud backup, Restore on new device |
| **Multi-device** | Up to 5 simultaneous sessions, Cross-device message sync |
| **Admin** | Dashboard metrics, User management, Content moderation, 90-day audit logs |

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Zustand, Socket.IO Client |
| **Backend** | Node.js 20, Express 4, TypeScript, Socket.IO 4 |
| **Database** | MongoDB Atlas (Mongoose ODM) |
| **Cache / Pub-Sub** | Redis (ioredis + Socket.IO Redis Adapter) |
| **Real-Time** | Socket.IO with Redis Adapter (horizontal scaling) |
| **Voice/Video** | WebRTC (RTCPeerConnection) + Coturn TURN server |
| **Media Storage** | AWS S3 (or S3-compatible) |
| **Push Notifications** | Firebase Cloud Messaging (FCM) |
| **Authentication** | JWT RS256, Google OAuth 2.0, bcrypt cost 12 |
| **Validation** | Zod schemas |
| **Sanitization** | DOMPurify (server-side via jsdom) |
| **Testing** | Jest, ts-jest, fast-check (property-based), Supertest, Testing Library |

---

## 🏗 System Architecture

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
        API[Express REST API :4000]
        SOCK[Socket.IO Server]
    end

    subgraph Data Layer
        MONGO[(MongoDB Atlas)]
        REDIS[(Redis — Sessions & Pub/Sub)]
        S3[(AWS S3 — Media Storage)]
    end

    subgraph External Services
        FCM[Firebase Cloud Messaging]
        TURN[Coturn TURN/STUN Server]
        GIPHY[Giphy API]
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
    API --> OAUTH
    WEB -->|WebRTC P2P| MOB
    WEB -->|TURN fallback| TURN
    WEB -->|GIF search| GIPHY
```

### Service Decomposition

```mermaid
graph LR
    subgraph Backend Services
        AUTH[Auth_Service]
        USER[User_Service]
        MSG[Message_Service]
        MEDIA[Media_Service]
        PRES[Presence_Service]
        GRP[Group_Service]
        ENC[Encryption_Service]
        NOTIF[Notification_Service]
        CALL[Call_Service]
        BACK[Backup_Service]
        ADMIN[Admin_Service]
        SOCK[Socket_Service]
    end

    SOCK --> AUTH
    SOCK --> MSG
    SOCK --> PRES
    SOCK --> CALL
    MSG --> NOTIF
    MSG --> MEDIA
    AUTH --> USER
    ADMIN --> USER
    ADMIN --> MSG
```

### Deployment Model

- **Monorepo** — `packages/backend` + `packages/frontend` via npm workspaces
- Backend is **stateless** — all session state lives in Redis
- Socket.IO uses `@socket.io/redis-adapter` so any backend instance can deliver events to any connected client
- MongoDB Atlas with replica sets for high availability
- Frontend static assets served via CDN (Vercel / CloudFront)

---

## 🗄 Database Schema

### Collections Overview

```mermaid
erDiagram
    USERS {
        ObjectId _id
        string username
        string email
        string phoneNumber
        string passwordHash
        string displayName
        string publicKey
        boolean isVerified
        boolean isSuspended
        object privacySettings
        object notificationSettings
        array pinnedConversations
        array devices
        number loginAttempts
        date lockedUntil
    }

    MESSAGES {
        ObjectId _id
        string conversationId
        ObjectId senderId
        ObjectId recipientId
        ObjectId groupId
        string type
        string content
        boolean isEncrypted
        string deliveryStatus
        array reactions
        boolean isDeletedForAll
        array deletedForUsers
    }

    GROUPS {
        ObjectId _id
        string name
        ObjectId createdBy
        array members
        number maxMembers
        boolean isActive
    }

    STORIES {
        ObjectId _id
        ObjectId authorId
        string type
        string mediaUrl
        array viewers
        date expiresAt
    }

    CALLS {
        ObjectId _id
        ObjectId callerId
        ObjectId calleeId
        string type
        string status
        number durationSeconds
        boolean usedTurnRelay
    }

    NOTIFICATIONS {
        ObjectId _id
        ObjectId userId
        string type
        string title
        string body
        boolean isRead
    }

    AUDITLOGS {
        ObjectId _id
        ObjectId adminId
        string action
        string targetType
        ObjectId targetId
        string ipAddress
        date createdAt
    }

    USERS ||--o{ MESSAGES : sends
    USERS ||--o{ GROUPS : "member of"
    USERS ||--o{ STORIES : creates
    USERS ||--o{ CALLS : "caller/callee"
    USERS ||--o{ NOTIFICATIONS : receives
    GROUPS ||--o{ MESSAGES : contains
```

### Redis Key Patterns

| Key Pattern | Type | TTL | Purpose |
|-------------|------|-----|---------|
| `session:{token}` | String (JSON) | 7 days | Refresh token store |
| `user:sessions:{userId}` | Set | — | Active session IDs per user |
| `blocklist:{jti}` | String | Remaining JWT TTL | Invalidated access tokens |
| `otp:{userId}` | String | 10 min | Registration OTP hash |
| `reset:{userId}` | String | 15 min | Password reset OTP hash |
| `loginAttempts:{userId}` | String | 15 min | Failed login counter |
| `presence:{userId}` | String | — | `online` / `offline` |
| `lastseen-update:{userId}` | String | 30 sec | Rate-limit guard for last-seen writes |
| `typing:{convId}:{userId}` | String | 3 sec | Typing indicator TTL |
| `call:timeout:{callId}` | String | 30 sec | Unanswered call timeout |
| `suspended:{userId}` | String | 5 min | Message spam suspension |

---

## 🔐 Authentication Flow

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Redis
    participant MongoDB

    Client->>API: POST /api/auth/register { username, email, password }
    API->>MongoDB: Check duplicate email/phone
    API->>MongoDB: Create User (isVerified: false)
    API->>Redis: Store OTP hash (10-min TTL)
    API-->>Client: { userId }

    Client->>API: POST /api/auth/verify-otp { userId, otp }
    API->>Redis: Validate OTP hash
    API->>MongoDB: Set isVerified: true
    API-->>Client: 200 OK

    Client->>API: POST /api/auth/login { email, password }
    API->>MongoDB: Find user, bcrypt.compare
    API->>Redis: Store refreshToken (7-day TTL)
    API->>Redis: Add to user:sessions:{userId} set
    API-->>Client: { accessToken (JWT 15m), refreshToken }

    Note over Client: Authenticated requests
    Client->>API: GET /api/... Authorization: Bearer {accessToken}
    API->>API: Verify JWT signature (RS256)
    API->>Redis: Check JTI not in blocklist
    API-->>Client: Response data

    Note over Client: Token refresh
    Client->>API: POST /api/auth/refresh { refreshToken }
    API->>Redis: Validate token exists
    API->>Redis: Delete old token (rotation)
    API->>Redis: Store new refreshToken
    API-->>Client: { accessToken, refreshToken }

    Note over Client: Logout
    Client->>API: POST /api/auth/logout
    API->>Redis: Delete refreshToken
    API->>Redis: Add JTI to blocklist
    API-->>Client: 200 OK
```

### Account Lockout Flow

```mermaid
flowchart TD
    A[Login attempt] --> B{Credentials valid?}
    B -->|Yes| C[Reset loginAttempts counter]
    C --> D[Issue JWT + refresh token]
    B -->|No| E[Increment Redis counter]
    E --> F{Counter >= 5?}
    F -->|No| G[Return 401 Wrong password]
    F -->|Yes| H[Set lockedUntil = now + 30min]
    H --> I[Send lockout notification]
    I --> J[Return 423 Account locked]
```

---

## 📡 WebRTC Signaling Flow

```mermaid
sequenceDiagram
    participant Caller
    participant Server
    participant Callee

    Caller->>Server: call:invite { calleeId, type: audio|video }
    Server->>Callee: call:incoming { callId, callerId, type }
    Note over Server: Start 30s timeout timer in Redis

    alt Callee accepts
        Callee->>Server: call:accept { callId }
        Server->>Caller: call:accepted { callId }

        Caller->>Server: webrtc:offer { callId, sdp }
        Server->>Callee: webrtc:offer { callId, sdp }

        Callee->>Server: webrtc:answer { callId, sdp }
        Server->>Caller: webrtc:answer { callId, sdp }

        loop ICE Candidate Exchange
            Caller->>Server: webrtc:ice-candidate { callId, candidate }
            Server->>Callee: webrtc:ice-candidate { callId, candidate }
            Callee->>Server: webrtc:ice-candidate { callId, candidate }
            Server->>Caller: webrtc:ice-candidate { callId, candidate }
        end

        Note over Caller,Callee: P2P connection established (STUN) or TURN relay

        alt Either party ends call
            Caller->>Server: call:end { callId }
            Server->>Callee: call:ended { callId, duration }
            Server->>MongoDB: Record durationSeconds
        end

    else Callee declines
        Callee->>Server: call:decline { callId }
        Server->>Caller: call:declined { callId }

    else 30s timeout (no answer)
        Server->>Caller: call:missed { callId }
        Server->>Callee: call:missed { callId }
    end
```

### ICE / TURN Strategy

```mermaid
flowchart LR
    A[Start ICE gathering] --> B[Try STUN first\nstun.l.google.com]
    B --> C{P2P reachable?}
    C -->|Yes| D[Direct P2P connection ✅]
    C -->|No - symmetric NAT| E[Fetch TURN credentials\nGET /api/calls/turn-credentials]
    E --> F[HMAC-SHA1 credentials\n24h TTL]
    F --> G[Route via TURN relay ✅]
```

---

## 🔄 Message Delivery Flow

```mermaid
sequenceDiagram
    participant Sender
    participant SocketServer
    participant MongoDB
    participant Recipient

    Sender->>SocketServer: message:send { conversationId, content, type }
    SocketServer->>MongoDB: Persist message (deliveryStatus: sent)
    SocketServer->>Recipient: message:new { ...message }
    SocketServer->>Sender: message:new (sync to other devices)

    Recipient->>SocketServer: message:delivered { messageId }
    SocketServer->>MongoDB: Update deliveryStatus: delivered
    SocketServer->>Sender: message:delivered { messageId }

    Note over Recipient: User opens conversation
    Recipient->>SocketServer: message:read { messageId }
    SocketServer->>MongoDB: Update deliveryStatus: read
    SocketServer->>Sender: message:read { messageId }

    Note over Sender: Ticks update: ✓ → ✓✓ → 🔵✓✓
```

### Offline Message Queuing

```mermaid
flowchart TD
    A[Sender sends message] --> B[Server persists to MongoDB\ndeliveryStatus: sent]
    B --> C{Recipient online?}
    C -->|Yes| D[Emit message:new via Socket.IO]
    C -->|No| E[Message stays in MongoDB\ndeliveryStatus: sent]
    E --> F[Recipient reconnects]
    F --> G[Server queries undelivered messages]
    G --> H[Emit each as message:new]
    H --> I[Call acknowledgeDelivery]
    I --> J[Update to delivered]
```

---

## 🔒 End-to-End Encryption

```mermaid
sequenceDiagram
    participant SenderClient
    participant Server
    participant RecipientClient

    Note over SenderClient: On account creation
    SenderClient->>SenderClient: generateKeyPair() — RSA-OAEP 2048-bit
    SenderClient->>Server: Upload publicKey (base64 SPKI)
    SenderClient->>SenderClient: Store privateKey in IndexedDB (encrypted)

    Note over SenderClient: Sending an encrypted message
    SenderClient->>Server: GET /api/users/:id (fetch recipient publicKey)
    SenderClient->>SenderClient: Generate AES-GCM-256 session key
    SenderClient->>SenderClient: Encrypt message with AES session key
    SenderClient->>SenderClient: Encrypt AES key with recipient RSA public key
    SenderClient->>Server: Send combined ciphertext (isEncrypted: true)
    Note over Server: Server stores ONLY ciphertext — cannot read message
    Server->>RecipientClient: Deliver ciphertext

    Note over RecipientClient: Decrypting
    RecipientClient->>RecipientClient: Load privateKey from IndexedDB
    RecipientClient->>RecipientClient: Decrypt AES key with RSA private key
    RecipientClient->>RecipientClient: Decrypt message with AES key
    RecipientClient->>RecipientClient: Display plaintext to user
```

---

## 📡 API Reference

### Authentication

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/auth/register` | — | Register with email/phone + password |
| `POST` | `/api/auth/verify-otp` | — | Verify OTP and activate account |
| `POST` | `/api/auth/login` | — | Login, receive JWT + refresh token |
| `POST` | `/api/auth/refresh` | — | Rotate refresh token, get new JWT |
| `POST` | `/api/auth/logout` | JWT | Invalidate tokens, close session |
| `POST` | `/api/auth/forgot-password` | — | Send password reset OTP |
| `POST` | `/api/auth/reset-password` | — | Reset password with OTP |
| `GET` | `/api/auth/oauth/google` | — | Initiate Google OAuth flow |
| `GET` | `/api/auth/oauth/google/callback` | — | Google OAuth callback |

### Users

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/users/me` | JWT | Get own profile |
| `PATCH` | `/api/users/me` | JWT | Update display name, bio, status |
| `POST` | `/api/users/me/avatar` | JWT | Upload profile picture (≤5 MB) |
| `PATCH` | `/api/users/me/settings` | JWT | Update notification/privacy settings |
| `GET` | `/api/users/search?q=` | JWT | Search users (min 2 chars) |
| `GET` | `/api/users/:userId` | JWT | Get user profile |
| `POST` | `/api/users/me/devices` | JWT | Register FCM device token |
| `DELETE` | `/api/users/me/devices/:token` | JWT | Unregister FCM device token |

### Messages & Conversations

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/conversations` | JWT | List all conversations |
| `GET` | `/api/conversations/:id/messages` | JWT | Get paginated message history |
| `POST` | `/api/conversations/:id/messages` | JWT | Send message (REST fallback) |
| `DELETE` | `/api/messages/:id` | JWT | Delete message (60-min window for all) |
| `POST` | `/api/messages/:id/reactions` | JWT | Add emoji reaction |
| `DELETE` | `/api/messages/:id/reactions` | JWT | Remove reaction |
| `GET` | `/api/messages/search?q=` | JWT | Full-text search message history |
| `PATCH` | `/api/conversations/:id/pin` | JWT | Pin/unpin conversation (max 3) |
| `PATCH` | `/api/conversations/:id/archive` | JWT | Archive/unarchive conversation |

### Groups

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/groups` | JWT | Create group (≥1 other member) |
| `GET` | `/api/groups/:id` | JWT | Get group details + members |
| `PATCH` | `/api/groups/:id` | JWT (admin) | Update group name/picture |
| `POST` | `/api/groups/:id/members` | JWT (admin) | Add member (max 1,000) |
| `DELETE` | `/api/groups/:id/members/:userId` | JWT (admin) | Remove member |
| `DELETE` | `/api/groups/:id/leave` | JWT | Leave group |

### Media

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/media/upload` | JWT | Upload file (multipart/form-data) |
| `GET` | `/api/media/:id` | JWT | Get media metadata |

### Stories

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/stories` | JWT | Post a story (expires in 24h) |
| `GET` | `/api/stories` | JWT | Get stories from contacts |
| `GET` | `/api/stories/:id/viewers` | JWT | Get viewer list (own stories) |
| `DELETE` | `/api/stories/:id` | JWT | Delete own story |
| `POST` | `/api/stories/:id/view` | JWT | Record story view |

### Calls

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/calls/history` | JWT | Get call history |
| `GET` | `/api/calls/turn-credentials` | JWT | Get short-lived TURN credentials |

### Admin

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/admin/dashboard` | JWT (admin) | Active users, throughput, error rate |
| `GET` | `/api/admin/users/search?q=` | JWT (admin) | Search users by username/email/phone |
| `POST` | `/api/admin/users/:id/suspend` | JWT (admin) | Suspend user + invalidate sessions |
| `DELETE` | `/api/admin/users/:id/suspend` | JWT (admin) | Unsuspend user |
| `POST` | `/api/admin/messages/:id/flag` | JWT (admin) | Flag message for review |
| `DELETE` | `/api/admin/messages/:id` | JWT (admin) | Remove message |
| `GET` | `/api/admin/audit-logs` | JWT (admin) | Paginated audit log (90-day retention) |

### Media Size Limits

| File Type | Formats | Max Size |
|-----------|---------|----------|
| Images | JPEG, PNG, WebP, GIF | 16 MB |
| Videos | MP4, MOV | 100 MB |
| Audio | MP3, AAC, OGG | 16 MB |
| Documents | PDF, DOCX | 100 MB |
| Profile picture | JPEG, PNG, WebP | 5 MB |

---

## 🔌 WebSocket Events

### Client → Server

| Event | Namespace | Payload | Description |
|-------|-----------|---------|-------------|
| `message:send` | `/chat` | `{ conversationId, content, type, mediaUrl?, replyToId? }` | Send message |
| `message:delivered` | `/chat` | `{ messageId }` | Acknowledge delivery |
| `message:read` | `/chat` | `{ messageId, conversationId }` | Mark as read |
| `typing:start` | `/chat` | `{ conversationId }` | Started typing |
| `typing:stop` | `/chat` | `{ conversationId }` | Stopped typing |
| `call:invite` | `/call` | `{ calleeId, type }` | Initiate call |
| `call:accept` | `/call` | `{ callId }` | Accept call |
| `call:decline` | `/call` | `{ callId }` | Decline call |
| `call:end` | `/call` | `{ callId }` | End call |
| `webrtc:offer` | `/call` | `{ callId, sdp }` | SDP offer |
| `webrtc:answer` | `/call` | `{ callId, sdp }` | SDP answer |
| `webrtc:ice-candidate` | `/call` | `{ callId, candidate }` | ICE candidate |
| `call:media-toggle` | `/call` | `{ callId, track, enabled }` | Mute/unmute |

### Server → Client

| Event | Namespace | Payload | Description |
|-------|-----------|---------|-------------|
| `message:new` | `/chat` | `Message` | New message |
| `message:delivered` | `/chat` | `{ messageId, deliveredAt }` | Delivered ✓✓ |
| `message:read` | `/chat` | `{ messageId, readAt }` | Read 🔵✓✓ |
| `message:deleted` | `/chat` | `{ messageId, scope }` | Message deleted |
| `message:reaction` | `/chat` | `{ messageId, reactions }` | Reaction update |
| `typing:start` | `/chat` | `{ conversationId, userId }` | Contact typing |
| `typing:stop` | `/chat` | `{ conversationId, userId }` | Stopped typing |
| `presence:online` | `/presence` | `{ userId }` | Contact online |
| `presence:offline` | `/presence` | `{ userId, lastSeen }` | Contact offline |
| `group:member-added` | `/chat` | `{ groupId, userId }` | Member joined |
| `group:member-removed` | `/chat` | `{ groupId, userId }` | Member removed |
| `group:updated` | `/chat` | `{ groupId, name?, pictureUrl? }` | Group updated |
| `call:incoming` | `/call` | `{ callId, callerId, type }` | Incoming call |
| `call:accepted` | `/call` | `{ callId }` | Call accepted |
| `call:declined` | `/call` | `{ callId }` | Call declined |
| `call:ended` | `/call` | `{ callId, duration }` | Call ended |
| `call:missed` | `/call` | `{ callId }` | Call missed (30s) |
| `sync:message` | `/chat` | `Message` | Multi-device sync |
| `sync:read-status` | `/chat` | `{ messageId, status }` | Read status sync |

---

## 🛡 Security

### Layers of Protection

```mermaid
graph TD
    A[Incoming Request] --> B[HTTPS / TLS]
    B --> C[HSTS Header]
    C --> D[CORS — allowed origins only]
    D --> E[Helmet security headers]
    E --> F{Authenticated?}
    F -->|No| G[Rate limit: 20 req/min per IP]
    F -->|Yes| H[Rate limit: 100 req/min per user]
    G --> I[Zod schema validation]
    H --> I
    I --> J[DOMPurify sanitization]
    J --> K[JWT RS256 verification]
    K --> L[JTI blocklist check]
    L --> M[Business logic]
```

| Threat | Mitigation |
|--------|-----------|
| Brute force login | 5 failures → 30-min account lock |
| Token theft | Short-lived JWT (15 min) + refresh rotation |
| XSS | DOMPurify sanitization on all text inputs |
| Injection | Mongoose parameterized queries, Zod validation |
| MITM | HTTPS enforced, HSTS header |
| Spam | 50 msg/min → 5-min suspension |
| Unauthorized API | JWT required on all endpoints except auth |
| Malicious files | MIME magic-byte validation + malware scan |
| Message interception | End-to-end encryption (RSA-OAEP + AES-GCM) |
| Session hijacking | Refresh token rotation on every use |
| Admin abuse | All admin actions logged to AuditLog (90 days) |

---

## 📁 Project Structure

```
real-time-chat-app/
├── packages/
│   ├── backend/
│   │   └── src/
│   │       ├── app.ts                  # Express app setup
│   │       ├── server.ts               # Entry point
│   │       ├── config/
│   │       │   ├── database.ts         # MongoDB connection
│   │       │   ├── redis.ts            # Redis client
│   │       │   └── passport.ts         # Google OAuth strategy
│   │       ├── middleware/
│   │       │   ├── authenticate.ts     # JWT verification
│   │       │   ├── rateLimiter.ts      # Rate limiting
│   │       │   ├── validate.ts         # Zod validation factory
│   │       │   ├── sanitize.ts         # DOMPurify sanitization
│   │       │   ├── requireAdmin.ts     # Admin role guard
│   │       │   ├── httpsRedirect.ts    # HTTP → HTTPS redirect
│   │       │   └── errorHandler.ts     # Global error handler
│   │       ├── models/
│   │       │   ├── User.ts
│   │       │   ├── Message.ts
│   │       │   ├── Group.ts
│   │       │   ├── Story.ts
│   │       │   ├── Call.ts
│   │       │   ├── Notification.ts
│   │       │   └── AuditLog.ts
│   │       ├── services/
│   │       │   ├── auth/               # Register, login, OTP, JWT
│   │       │   ├── user/               # Profile, search, settings
│   │       │   ├── message/            # Send, delete, react, search
│   │       │   ├── presence/           # Online/offline, last seen
│   │       │   ├── group/              # Create, members, admin ops
│   │       │   ├── media/              # S3 upload, validation
│   │       │   ├── notification/       # FCM push notifications
│   │       │   ├── call/               # WebRTC signaling
│   │       │   ├── story/              # 24h stories
│   │       │   ├── backup/             # AES-256 backup/restore
│   │       │   └── admin/              # Dashboard, moderation
│   │       ├── socket/
│   │       │   ├── index.ts            # Socket.IO + Redis adapter
│   │       │   ├── chat.handler.ts     # Message events
│   │       │   ├── typing.handler.ts   # Typing indicators
│   │       │   ├── call.handler.ts     # WebRTC signaling
│   │       │   └── offline.handler.ts  # Offline message delivery
│   │       ├── routes/
│   │       │   ├── auth.routes.ts
│   │       │   ├── user.routes.ts
│   │       │   ├── message.routes.ts
│   │       │   ├── group.routes.ts
│   │       │   ├── media.routes.ts
│   │       │   ├── call.routes.ts
│   │       │   ├── story.routes.ts
│   │       │   └── admin.routes.ts
│   │       └── utils/
│   │           ├── message.serializer.ts
│   │           └── media.serializer.ts
│   └── frontend/
│       └── src/
│           ├── App.tsx                 # Routes
│           ├── main.tsx                # Entry point
│           ├── types/index.ts          # Shared TypeScript types
│           ├── store/
│           │   ├── authStore.ts        # Auth state (Zustand)
│           │   ├── chatStore.ts        # Messages, conversations
│           │   ├── presenceStore.ts    # Online status
│           │   └── callStore.ts        # Active/incoming calls
│           ├── services/
│           │   ├── api.ts              # Axios + JWT interceptor
│           │   ├── socket.service.ts   # Socket.IO client
│           │   ├── webrtc.service.ts   # RTCPeerConnection
│           │   └── encryption.service.ts # E2EE (Web Crypto API)
│           ├── guards/
│           │   ├── AuthGuard.tsx
│           │   └── AdminGuard.tsx
│           ├── hooks/
│           │   └── useDarkMode.ts
│           ├── pages/
│           │   ├── LoginPage.tsx
│           │   ├── RegisterPage.tsx
│           │   ├── ForgotPasswordPage.tsx
│           │   ├── ResetPasswordPage.tsx
│           │   ├── ChatPage.tsx
│           │   ├── ProfilePage.tsx
│           │   └── AdminPage.tsx
│           └── components/
│               ├── chat/               # ChatList, ConversationView, MessageBubble, MessageInput
│               ├── call/               # IncomingCallModal, CallScreen
│               ├── media/              # MediaPreview, MediaViewer, VoiceRecorder, VoiceMessagePlayer
│               ├── group/              # CreateGroupModal, GroupInfoPanel
│               ├── stories/            # StoryRing, StoryViewer, StoryComposer
│               ├── presence/           # OnlineIndicator
│               ├── settings/           # NotificationSettings, PrivacySettings
│               └── admin/              # DashboardMetrics, UserManagement, ContentModeration, AuditLogTable
├── .eslintrc.js
├── .prettierrc
├── .gitignore
├── package.json                        # npm workspaces root
├── tsconfig.json                       # Base TypeScript config
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 20 — [nodejs.org](https://nodejs.org)
- **MongoDB** — local or [MongoDB Atlas](https://mongodb.com/atlas) (free tier)
- **Redis** — local or [Redis Cloud](https://redis.io/cloud) (free tier)

### 1. Install dependencies

```bash
cd "c:\SUMMER PROJECTS\chat application"
npm install
```

### 2. Set up environment files

```bash
# Windows CMD
copy packages\backend\.env.example packages\backend\.env
copy packages\frontend\.env.example packages\frontend\.env
```

### 3. Generate JWT key pair (RS256)

```powershell
# Generate keys
openssl genrsa -out private.pem 2048
openssl rsa -in private.pem -pubout -out public.pem

# Base64-encode them
[Convert]::ToBase64String([IO.File]::ReadAllBytes("private.pem")) | Out-File -NoNewline jwt_private.txt
[Convert]::ToBase64String([IO.File]::ReadAllBytes("public.pem"))  | Out-File -NoNewline jwt_public.txt
```

Paste the contents of `jwt_private.txt` → `JWT_PRIVATE_KEY` and `jwt_public.txt` → `JWT_PUBLIC_KEY` in `packages/backend/.env`.

### 4. Fill in `packages/backend/.env`

```env
NODE_ENV=development
PORT=4000
FRONTEND_URL=http://localhost:5173
MONGODB_URI=mongodb://localhost:27017/chat-app
REDIS_URL=redis://localhost:6379
JWT_PRIVATE_KEY=<base64 private key>
JWT_PUBLIC_KEY=<base64 public key>
JWT_ACCESS_TOKEN_EXPIRY=15m
JWT_REFRESH_TOKEN_EXPIRY=7d
TURN_SECRET=dev-secret
```

### 5. Start the app

```bash
npm run dev
```

- Backend → `http://localhost:4000`
- Frontend → `http://localhost:5173`

### 6. Create your first account

1. Open `http://localhost:5173` → click **Register**
2. Fill in username, email, password
3. The OTP prints to the **backend terminal** (dev mode stub) — copy and paste it
4. Log in and start chatting

---

## 📱 Running on Mobile

Your phone and PC must be on the **same WiFi network**.

1. Find your PC's IP: run `ipconfig` → look for **IPv4 Address** (e.g. `10.215.173.94`)
2. Update `packages/frontend/.env`:
   ```env
   VITE_API_URL=http://10.215.173.94:4000
   VITE_SOCKET_URL=http://10.215.173.94:4000
   ```
3. `vite.config.ts` already has `host: '0.0.0.0'` set
4. Run `npm run dev`
5. Open `http://10.215.173.94:5173` on your phone's browser

To install as a home screen app (PWA): on Android tap **⋮ → Add to Home screen**, on iPhone tap **Share → Add to Home Screen**.

---

## ⚙️ Environment Variables

### Backend (`packages/backend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGODB_URI` | ✅ | MongoDB connection string |
| `REDIS_URL` | ✅ | Redis connection URL |
| `JWT_PRIVATE_KEY` | ✅ | Base64-encoded RSA private key (RS256) |
| `JWT_PUBLIC_KEY` | ✅ | Base64-encoded RSA public key (RS256) |
| `JWT_ACCESS_TOKEN_EXPIRY` | ✅ | e.g. `15m` |
| `JWT_REFRESH_TOKEN_EXPIRY` | ✅ | e.g. `7d` |
| `FRONTEND_URL` | ✅ | CORS allowed origin |
| `PORT` | — | Default `4000` |
| `AWS_ACCESS_KEY_ID` | — | S3 media uploads |
| `AWS_SECRET_ACCESS_KEY` | — | S3 media uploads |
| `S3_BUCKET` | — | S3 bucket name |
| `FCM_SERVICE_ACCOUNT_KEY_PATH` | — | Firebase push notifications |
| `TURN_SECRET` | — | TURN server HMAC secret |
| `GOOGLE_CLIENT_ID` | — | Google OAuth |
| `GOOGLE_CLIENT_SECRET` | — | Google OAuth |

### Frontend (`packages/frontend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_API_URL` | ✅ | Backend REST API URL |
| `VITE_SOCKET_URL` | ✅ | Socket.IO server URL |
| `VITE_GIPHY_API_KEY` | — | GIF search (get free key at giphy.com) |
| `VITE_ENABLE_E2EE` | — | Enable end-to-end encryption |
| `VITE_ENABLE_CALLS` | — | Enable voice/video calls |
| `VITE_ENABLE_STORIES` | — | Enable stories feature |

---

## 📜 Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start backend + frontend concurrently |
| `npm run dev:backend` | Backend only (nodemon + ts-node) |
| `npm run dev:frontend` | Frontend only (Vite dev server) |
| `npm run build` | Production build for both packages |
| `npm run test` | Run all tests |
| `npm run test:backend` | Backend Jest tests |
| `npm run test:frontend` | Frontend Jest + Testing Library tests |
| `npm run lint` | ESLint all TypeScript files |
| `npm run lint:fix` | Auto-fix lint issues |
| `npm run format` | Prettier format all source files |

---

## 📋 Requirements Summary

| # | Requirement | Key Constraint |
|---|-------------|----------------|
| 1 | User Registration | OTP verification, bcrypt cost 12, duplicate check |
| 2 | Login & Session | JWT 15-min, refresh 7-day, 5-failure lockout 30-min |
| 3 | Password Reset | OTP valid 15-min, invalidates all sessions |
| 4 | Profile Management | Picture ≤5 MB, updates visible within 5s |
| 5 | User Search | Min 2 chars, results within 500ms, privacy respected |
| 6 | 1-to-1 Messaging | Delivery within 200ms, offline queue, 4096 char limit |
| 7 | Group Chat | Up to 1,000 members, admin-only add/remove |
| 8 | Typing Indicators | Broadcast within 100ms, auto-stop after 3s |
| 9 | Presence | Online/offline within 1s, last-seen rate-limited 30s |
| 10 | Media Sharing | Images 16MB, Videos 100MB, malware scan |
| 11 | Voice Messages | AAC/OGG, ≤16MB, 5-min max recording |
| 12 | Emoji & GIF | Full Unicode set, Giphy search within 2s |
| 13 | Message Reactions | Broadcast within 200ms, one reaction per user |
| 14 | Message Deletion | Delete for all within 60-min window |
| 15 | Push Notifications | FCM within 5s, @mention overrides mute, 3 retries |
| 16 | Voice Calling | WebRTC P2P, TURN fallback, 30s timeout |
| 17 | Video Calling | Camera/mic permissions, TURN fallback |
| 18 | End-to-End Encryption | RSA-OAEP + AES-GCM-256, server stores only ciphertext |
| 19 | Multi-Device Sync | Up to 5 sessions, sync within 1s |
| 20 | Stories | 24h auto-expiry, view tracking |
| 21 | Chat Backup | AES-256-GCM, 3 retries on failure |
| 22 | Chat Organization | Max 3 pinned, archive, full-text search within 1s |
| 23 | Dark Mode | Instant toggle, persisted, respects OS preference |
| 24 | Security | Rate limiting, Zod validation, DOMPurify, HTTPS |
| 25 | Admin Dashboard | Metrics refresh 30s, audit logs 90-day retention |
| 26 | Scalability | 10,000 concurrent WS connections, Redis pub/sub |
| 27 | Serialization | Round-trip integrity for messages and media metadata |

---

## 🌐 Deployment (Production)

| Service | Provider | Notes |
|---------|----------|-------|
| Backend | [Railway](https://railway.app) | Set all env vars in Railway dashboard |
| Frontend | [Vercel](https://vercel.com) | Set `VITE_API_URL` to Railway backend URL |
| Database | [MongoDB Atlas](https://mongodb.com/atlas) | Free M0 cluster |
| Redis | [Redis Cloud](https://redis.io/cloud) | Free 30MB tier |
| Media | [AWS S3](https://aws.amazon.com/s3) | Or Cloudinary |
| TURN | [Metered](https://www.metered.ca/tools/openrelay) | Free TURN server |

---

*Built with ❤️ — a full-stack real-time chat platform demonstrating Socket.IO, WebRTC, E2EE, and scalable Node.js architecture.*
