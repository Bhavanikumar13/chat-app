# Implementation Plan: Real-Time Chat Application

## Overview

Implementation follows a bottom-up dependency order: project scaffolding → data models → authentication → core messaging → real-time features → media → calls → notifications → admin → frontend UI. Each phase builds on the previous and is validated before proceeding.

The stack is: **TypeScript** throughout, **Node.js/Express** backend, **React** frontend, **MongoDB/Mongoose**, **Redis**, **Socket.IO**, **WebRTC**, **fast-check** for property-based tests, **Jest** for all tests.

---

## Tasks

- [x] 1. Monorepo project setup and tooling
  - Initialize a monorepo with `npm workspaces` containing `packages/backend` and `packages/frontend`
  - Configure root-level `tsconfig.json` with path aliases; extend per-package
  - Set up ESLint + Prettier with shared config at root
  - Add `.env.example` files for both packages documenting all required environment variables (MongoDB URI, Redis URL, JWT keys, S3 config, FCM key, TURN credentials, etc.)
  - Configure `nodemon` + `ts-node` for backend dev; `vite` for frontend dev
  - _Requirements: 26.1_

- [x] 2. Backend core infrastructure
  - [x] 2.1 Express application bootstrap
    - Create `packages/backend/src/app.ts` with Express app, CORS (allowed origins from env), helmet, compression, and JSON body parser
    - Create `packages/backend/src/server.ts` entry point that attaches HTTP server and starts listening
    - Add global error handler middleware that formats errors as `{ error: { code, message, fields? } }`
    - Add request logging middleware (morgan)
    - _Requirements: 24.1, 24.5_

  - [x] 2.2 MongoDB connection and Mongoose setup
    - Create `src/config/database.ts` that connects to MongoDB Atlas using `MONGODB_URI` env var with retry logic
    - Export a `connectDB()` function called on server startup
    - _Requirements: 26.3_

  - [x] 2.3 Redis connection setup
    - Create `src/config/redis.ts` that creates an `ioredis` client using `REDIS_URL` env var
    - Export the client for use by rate limiter, session store, and Socket.IO adapter
    - _Requirements: 26.1_

  - [x] 2.4 HTTPS redirect and security headers middleware
    - Add middleware to redirect HTTP → HTTPS in production
    - Add HSTS header: `Strict-Transport-Security: max-age=31536000; includeSubDomains`
    - _Requirements: 24.5_

- [ ] 3. Data models (Mongoose schemas)
  - [x] 3.1 User model
    - Create `src/models/User.ts` with the full User schema including nested `privacySettings`, `notificationSettings`, `devices`, `oauthProviders`, `pinnedConversations`
    - Add indexes: unique on `username`, unique sparse on `email`, unique sparse on `phoneNumber`
    - Add pre-save hook to enforce `pinnedConversations.length <= 3`
    - _Requirements: 1.1, 4.1, 22.2_

  - [x] 3.2 Message model
    - Create `src/models/Message.ts` with the full Message schema including `reactions`, `mediaMetadata`, `deliveryStatus`, `deletedForUsers`
    - Add compound index on `{ conversationId, createdAt }`; index on `senderId`; text index on `content` for search
    - _Requirements: 6.2, 13.1, 14.1, 22.4_

  - [x] 3.3 Group model
    - Create `src/models/Group.ts` with Group schema including `members` array with role and joinedAt
    - Add index on `members.userId`
    - _Requirements: 7.1, 7.5_

  - [x] 3.4 Story model
    - Create `src/models/Story.ts` with Story schema including `viewers` array and `expiresAt`
    - Add TTL index on `expiresAt` for automatic expiry
    - _Requirements: 20.1, 20.2_

  - [ ] 3.5 Call, Notification, and AuditLog models
    - Create `src/models/Call.ts`, `src/models/Notification.ts`, `src/models/AuditLog.ts`
    - Add TTL index on `AuditLog.createdAt` (90-day retention)
    - _Requirements: 16.4, 25.5_

- [~] 4. Checkpoint — Ensure MongoDB connects and all models compile without errors
  - Run `npx ts-node src/server.ts` and verify connection; ask the user if questions arise.

- [ ] 5. Authentication service
  - [~] 5.1 Implement Auth_Service core (register, OTP, login, logout)
    - Create `src/services/auth/auth.service.ts`
    - `register()`: validate input with zod, check for duplicate email/phone, hash password with bcrypt (cost 12), create User, generate 6-digit OTP, store OTP hash in Redis with 10-min TTL, send OTP (stub email/SMS sender)
    - `verifyOTP()`: retrieve OTP hash from Redis, compare, activate user, delete OTP from Redis
    - `login()`: find user, compare password, check lockout state, issue JWT (RS256, 15-min) + refresh token (UUID, stored in Redis with 7-day TTL), add to `user:sessions:{userId}` set
    - `logout()`: delete refresh token from Redis, remove from sessions set, add access token JTI to Redis blocklist with remaining TTL
    - _Requirements: 1.1, 1.2, 1.3, 1.6, 2.1, 2.4_

  - [~] 5.2 Implement refresh token rotation and account lockout
    - `refreshToken()`: validate refresh token in Redis, delete old token, issue new token pair (rotation)
    - Account lockout: increment `loginAttempts` counter in Redis; after 5 failures within 15 min, set `lockedUntil = now + 30min` on User document and send notification
    - _Requirements: 2.2, 2.3_

  - [~] 5.3 Implement password reset flow
    - `requestPasswordReset()`: find user by email/phone, generate reset OTP, store in Redis with 15-min TTL, send via email/SMS stub
    - `resetPassword()`: validate OTP, check new password complexity and not-same-as-current, update `passwordHash`, invalidate all sessions for user
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

  - [~] 5.4 Implement OAuth 2.0 (Google)
    - Add `passport-google-oauth20` strategy
    - On callback: find or create user by OAuth provider ID, issue token pair
    - _Requirements: 2.6_

  - [~] 5.5 JWT authentication middleware
    - Create `src/middleware/authenticate.ts` that verifies JWT signature (RS256 public key), checks JTI blocklist in Redis, attaches `req.user` to request
    - Return 401 if token is missing, expired, or blocklisted
    - _Requirements: 2.5, 24.2_

  - [ ]* 5.6 Write property tests for Auth_Service
    - **Property 3: Password Storage Invariant** — for any valid password, stored hash starts with `$2b$12$` and does not equal plaintext
    - **Property 4: Duplicate Registration Rejection** — for any email, second registration with same email is rejected
    - **Property 5: Input Validation Rejection** — for any password < 8 chars or missing fields, registration is rejected with field-level errors
    - **Property 6: Token Invalidation After Logout** — for any session, after logout both tokens are rejected
    - **Property 7: Refresh Token Rotation** — for any refresh token, second use after rotation is rejected
    - _Requirements: 1.4, 1.5, 1.6, 2.2, 2.4_

  - [~] 5.7 Auth REST routes
    - Create `src/routes/auth.routes.ts` with all auth endpoints (register, verify-otp, login, refresh, logout, forgot-password, reset-password, oauth)
    - Apply zod validation middleware to each route
    - _Requirements: 1.1–1.6, 2.1–2.6, 3.1–3.4_

- [ ] 6. Rate limiting middleware
  - Create `src/middleware/rateLimiter.ts` using `express-rate-limit` with Redis store
  - Authenticated limiter: 100 req/min keyed by `req.user.id`
  - Unauthenticated limiter: 20 req/min keyed by IP
  - Message spam limiter: 50 messages/min per user → 5-min suspension + log event
  - Return 429 with `{ error: { code: 'RATE_LIMIT_EXCEEDED', retryAfter } }`
  - _Requirements: 24.3, 24.6_

  - [ ]* 6.1 Write property test for rate limiting
    - **Property 26: Rate Limiting Enforcement** — for any user sending > 100 requests in 60s, requests beyond 100 receive 429
    - _Requirements: 24.3_

- [ ] 7. Input validation and sanitization middleware
  - Create `src/middleware/validate.ts` — zod schema validator factory that returns 400 with field errors on failure
  - Create `src/middleware/sanitize.ts` — sanitizes string fields using `isomorphic-dompurify` before they reach service layer
  - _Requirements: 24.1, 24.4_

  - [ ]* 7.1 Write property test for input sanitization
    - **Property 27: Input Sanitization** — for any input containing `<script>` tags or SQL injection patterns, sanitized output does not contain executable script content
    - **Property 28: Schema Validation Rejection** — for any payload missing required fields or with wrong types, response is 400
    - _Requirements: 24.1, 24.4_

- [~] 8. Checkpoint — Auth endpoints working end-to-end; run all auth tests
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. User profile and search
  - [~] 9.1 Implement user profile service
    - Create `src/services/user/user.service.ts`
    - `updateProfile()`: validate fields, update User document, return updated profile
    - `updateSettings()`: update `privacySettings` and `notificationSettings`
    - `pinConversation()`: enforce max 3 pinned; add to `pinnedConversations`
    - `archiveConversation()`: add to archived list, suppress notifications
    - _Requirements: 4.1, 4.5, 22.1, 22.2, 22.3_

  - [~] 9.2 Implement user search
    - `searchUsers()`: MongoDB text search on `username` and `displayName`, minimum 2 chars, exclude blocked users, omit phone number for private profiles, return within 500ms
    - _Requirements: 5.1, 5.2, 5.3_

  - [~] 9.3 User REST routes
    - Create `src/routes/user.routes.ts` with GET /me, PATCH /me, PATCH /me/settings, GET /search, GET /:userId, POST /me/devices, DELETE /me/devices/:token
    - _Requirements: 4.1–4.5, 5.1–5.3_

  - [ ]* 9.4 Write property tests for user service
    - **Property 8: Profile Update Round-Trip** — for any valid profile update, retrieving profile returns submitted values
    - **Property 9: Search Excludes Blocked Users** — for any search query, results never contain blocked users
    - **Property 10: Private Profile Phone Omission** — for any user with `showLastSeen: false`, presence query returns `lastSeen: null`
    - **Property 19: Pinned Conversation Limit** — for any user with 3 pinned conversations, 4th pin is rejected
    - _Requirements: 4.1, 5.2, 5.3, 22.2_

- [ ] 10. Message service
  - [~] 10.1 Implement Message_Service core
    - Create `src/services/message/message.service.ts`
    - `sendMessage()`: validate payload against Message schema (zod), persist to MongoDB with `deliveryStatus: 'sent'`, return saved message
    - `acknowledgeDelivery()`: update status to `delivered`, return updated message
    - `markRead()`: update status to `read`, return updated message; enforce monotonicity (no regression)
    - `getConversationHistory()`: paginated query by `conversationId` sorted by `createdAt` desc, cursor-based pagination
    - _Requirements: 6.2, 6.3, 6.4, 6.7_

  - [~] 10.2 Implement message deletion
    - `deleteMessage()`: if within 60 min and scope is `'all'`, set `isDeletedForAll: true`; if after 60 min or scope is `'self'`, add userId to `deletedForUsers`
    - _Requirements: 14.1, 14.3, 14.4_

  - [~] 10.3 Implement message reactions
    - `addReaction()`: upsert reaction in `reactions` array (one reaction per user per message), return updated reactions
    - `removeReaction()`: pull reaction from array, return updated reactions
    - _Requirements: 13.1, 13.2_

  - [~] 10.4 Implement message search
    - `searchMessages()`: MongoDB text search on `content` field filtered by userId's conversations, minimum 2 chars, ranked by recency
    - _Requirements: 22.4_

  - [ ]* 10.5 Write property tests for Message_Service
    - **Property 1: Message Serialization Round-Trip** — for any valid Message object, serialize → deserialize produces deeply equal object
    - **Property 11: Delivery Status Monotonicity** — for any message, status never regresses from read → delivered or delivered → sent
    - **Property 12: Message Length Enforcement** — for any text > 4096 chars, sendMessage is rejected
    - **Property 24: Message Deletion Scope** — for any message deleted within 60 min, all participants see deletion; after 60 min, only requesting user
    - _Requirements: 6.7, 13.1, 14.1, 14.3, 27.4_

  - [~] 10.6 Message serialization utilities
    - Create `src/utils/message.serializer.ts` with `serializeMessage(msg: Message): string` and `deserializeMessage(json: string): Message`
    - Validate deserialized output against zod Message schema
    - _Requirements: 27.1, 27.2, 27.3_

  - [~] 10.7 Message REST routes
    - Create `src/routes/message.routes.ts` with GET /conversations, GET /conversations/:id/messages, POST /conversations/:id/messages, DELETE /messages/:id, POST/DELETE /messages/:id/reactions, GET /messages/search
    - _Requirements: 6.2–6.7, 13.1–13.3, 14.1–14.4, 22.4_

- [ ] 11. Socket.IO server setup
  - [~] 11.1 Initialize Socket.IO with Redis adapter
    - Create `src/socket/index.ts` that attaches Socket.IO to the HTTP server
    - Configure `@socket.io/redis-adapter` using the Redis client
    - Define namespaces: `/chat`, `/presence`, `/call`, `/notification`
    - _Requirements: 26.1, 26.2_

  - [~] 11.2 Socket authentication middleware
    - Add JWT verification middleware to all Socket.IO namespaces
    - On connect: join `userId` room and all conversation rooms for that user
    - On connect error: emit `error` event and disconnect
    - _Requirements: 24.2_

  - [~] 11.3 Implement real-time message delivery
    - Handle `message:send` event: call `Message_Service.sendMessage()`, emit `message:new` to recipient's room, emit `message:new` to all other devices of sender (multi-device sync)
    - Handle `message:delivered` event: call `acknowledgeDelivery()`, emit `message:delivered` to sender's room
    - Handle `message:read` event: call `markRead()`, emit `message:read` to sender's room, emit `sync:read-status` to all sender's devices
    - Handle `message:delete` and `message:reaction` events similarly
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 13.1, 14.1, 19.2, 19.3_

  - [~] 11.4 Implement offline message queuing and delivery
    - On user reconnect (Socket connect event): query MongoDB for messages with `deliveryStatus: 'sent'` addressed to this user, emit each as `message:new`, then call `acknowledgeDelivery()`
    - _Requirements: 6.5_

  - [~] 11.5 Implement client-side retry logic (frontend)
    - In `packages/frontend/src/services/socket.service.ts`, wrap `message:send` emission with retry logic: up to 3 attempts with exponential backoff (1s, 2s, 4s); show delivery-failure indicator after all retries fail
    - _Requirements: 6.6_

- [~] 12. Typing indicators
  - Handle `typing:start` event: emit `typing:start` to conversation room (excluding sender), set Redis key `typing:{conversationId}:{userId}` with 3s TTL
  - Handle `typing:stop` event: delete Redis key, emit `typing:stop` to conversation room
  - Auto-stop: Redis key expiry triggers `typing:stop` broadcast via keyspace notifications
  - _Requirements: 8.1, 8.2, 8.3_

- [ ] 13. Presence service
  - [~] 13.1 Implement Presence_Service
    - Create `src/services/presence/presence.service.ts`
    - `markOnline()`: set `presence:{userId}` in Redis to `online`, broadcast `presence:online` to user's contacts via Socket.IO
    - `markOffline()`: set to `offline`, record `lastSeen` in MongoDB (rate-limited: update at most once per 30s using Redis TTL guard), broadcast `presence:offline`
    - `getPresence()`: read from Redis; if `showLastSeen: false`, return `lastSeen: null`
    - `updateLastSeen()`: check Redis key `lastseen-update:{userId}` (30s TTL); only write to MongoDB if key absent
    - _Requirements: 9.1, 9.2, 9.3, 9.4_

  - [ ]* 13.2 Write property tests for Presence_Service
    - **Property 10: Private Profile Last-Seen Omission** — for any user with `showLastSeen: false`, `getPresence()` returns `lastSeen: null`
    - **Property 29: Presence Last-Seen Rate Limiting** — for any burst of events within 30s, MongoDB last-seen is updated at most once
    - _Requirements: 9.3, 9.4_

- [~] 14. Checkpoint — Real-time messaging working end-to-end; run all message and socket tests
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 15. Group chat service
  - [~] 15.1 Implement Group_Service
    - Create `src/services/group/group.service.ts`
    - `createGroup()`: validate member list (≥1 other user), create Group document with creator as admin, emit `group:member-added` to all initial members via Socket.IO
    - `addMember()`: verify requester is admin, check group size < 1000, add member, emit `group:member-added`
    - `removeMember()`: verify requester is admin, remove member, emit `group:member-removed`
    - `updateGroup()`: verify requester is admin, update name/picture, emit `group:updated`
    - _Requirements: 7.1, 7.2, 7.3, 7.5, 7.6, 7.7_

  - [ ]* 15.2 Write property tests for Group_Service
    - **Property 13: Group Admin Permission Enforcement** — for any non-admin user, add/remove member operations are rejected with permission-denied
    - **Property 14: Group Capacity Enforcement** — for any group at 1000 members, add-member is rejected
    - _Requirements: 7.5, 7.6_

  - [~] 15.3 Group REST routes
    - Create `src/routes/group.routes.ts` with POST /groups, GET /groups/:id, PATCH /groups/:id, POST /groups/:id/members, DELETE /groups/:id/members/:userId, DELETE /groups/:id/leave
    - _Requirements: 7.1–7.7_

- [ ] 16. Media service
  - [~] 16.1 Implement Media_Service upload pipeline
    - Create `src/services/media/media.service.ts`
    - `uploadMedia()`: validate MIME type using `file-type` library (magic bytes), enforce per-type size limits, scan for malware via configured scanner, upload to S3 using `@aws-sdk/client-s3`, generate thumbnail (Sharp for images, FFmpeg for videos), return `MediaMetadata`
    - _Requirements: 10.1, 10.2, 10.3, 10.5, 10.6_

  - [~] 16.2 Implement media metadata serialization
    - Create `src/utils/media.serializer.ts` with `serializeMediaMetadata()` and `deserializeMediaMetadata()`
    - Validate against zod MediaMetadata schema on deserialization
    - _Requirements: 27.5, 27.6_

  - [ ]* 16.3 Write property tests for Media_Service
    - **Property 2: Media Metadata Serialization Round-Trip** — for any valid MediaMetadata object, serialize → deserialize produces deeply equal object
    - **Property 23: Media Size Limit Enforcement** — for any file exceeding per-type limit, upload is rejected with descriptive error
    - _Requirements: 10.2, 10.3, 27.6_

  - [~] 16.4 Media REST routes
    - Create `src/routes/media.routes.ts` with POST /media/upload (multipart, `multer` middleware), GET /media/:id
    - _Requirements: 10.1–10.6_

- [~] 17. Voice messages
  - Extend Media_Service to handle voice message uploads (AAC/OGG, ≤16 MB)
  - Add duration metadata extraction via FFmpeg probe
  - Frontend: implement `VoiceRecorder` component using `MediaRecorder` API; enforce 5-minute max duration; encode as OGG/Opus
  - _Requirements: 11.1, 11.2, 11.3, 11.4_

- [~] 18. Emoji and GIF support (frontend)
  - Implement `EmojiPicker` component using `emoji-mart` library with full Unicode set
  - Implement `GifPicker` component that queries Giphy API (debounced, 2s timeout), displays results in grid
  - On GIF selection, include GIF URL in message payload as type `'gif'`
  - _Requirements: 12.1, 12.2, 12.3, 12.4_

- [~] 19. Checkpoint — Media upload, voice messages, and emoji/GIF working; run all media tests
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 20. End-to-end encryption service (frontend)
  - [~] 20.1 Implement Encryption_Service on client
    - Create `packages/frontend/src/services/encryption.service.ts`
    - `generateKeyPair()`: use Web Crypto API, RSA-OAEP 2048-bit
    - `exportPublicKey()`: export as base64 SPKI string for upload to server
    - `encryptMessage()`: hybrid encryption — generate AES-GCM-256 session key, encrypt message, encrypt session key with recipient's RSA public key, return combined ciphertext
    - `decryptMessage()`: decrypt session key with own RSA private key, decrypt message with session key
    - Store private key in IndexedDB encrypted with user PIN
    - _Requirements: 18.1, 18.2, 18.3_

  - [ ]* 20.2 Write property tests for Encryption_Service
    - **Property 15: E2EE Encrypt-Decrypt Round-Trip** — for any plaintext and any RSA key pair, encrypt then decrypt produces original plaintext
    - **Property 16: E2EE Ciphertext Opacity** — for any plaintext, the ciphertext does not equal the plaintext
    - **Property 17: Unique Key Pair Per User** — for any two distinct key generation calls, the resulting public keys are different
    - _Requirements: 18.1, 18.2, 18.3, 18.4_

  - [~] 20.3 Register public key on account creation
    - After registration + OTP verification, call `generateKeyPair()`, upload public key to `PATCH /api/users/me` (add `publicKey` field), store private key in IndexedDB
    - _Requirements: 18.1_

  - [~] 20.4 Enforce server-side ciphertext storage
    - In Message_Service, when `isEncrypted: true`, store `content` as-is (ciphertext); add assertion in tests that stored content ≠ plaintext for encrypted messages
    - _Requirements: 18.4_

- [ ] 21. Multi-device synchronization
  - [~] 21.1 Session limit enforcement
    - In `Auth_Service.login()`: check `user:sessions:{userId}` set size; if ≥ 5, reject login with `SESSION_LIMIT_EXCEEDED` error
    - _Requirements: 19.4_

  - [ ]* 21.2 Write property test for session limit
    - **Property 18: Session Limit Enforcement** — for any user with 5 active sessions, 6th login is rejected
    - _Requirements: 19.4_

  - [~] 21.3 Message history delivery on new device login
    - After successful login on a new device, emit `sync:history` event via Socket.IO containing the user's full conversation list and recent messages (last 50 per conversation)
    - _Requirements: 19.1_

  - [~] 21.4 Cross-device event sync
    - In Socket.IO message handlers, after processing any message/read-status event, emit sync events to all other active sockets of the same user (using `user:{userId}` room)
    - _Requirements: 19.2, 19.3_

- [ ] 22. Push notifications
  - [~] 22.1 Implement Notification_Service
    - Create `src/services/notification/notification.service.ts`
    - `shouldNotify()`: check if conversation is muted; if muted, only notify for @mentions
    - `sendPushNotification()`: look up user's FCM tokens, send via Firebase Admin SDK, retry up to 3 times with exponential backoff on failure
    - Integrate into message delivery flow: after `message:new` is emitted, call `sendPushNotification()` for offline recipients
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5_

  - [ ]* 22.2 Write property tests for Notification_Service
    - **Property 20: Notification Mute Suppression with Mention Override** — for any muted conversation, regular messages are suppressed but @mentions are delivered
    - _Requirements: 15.2, 15.3_

- [ ] 23. Voice and video calling
  - [~] 23.1 Implement Call_Service signaling
    - Create `src/services/call/call.service.ts`
    - `initiateCall()`: create Call document, emit `call:incoming` to callee via Socket.IO, start 30s timeout timer in Redis
    - `acceptCall()`: update Call status to `active`, emit `call:accepted` to caller
    - `declineCall()`: update status to `declined`, emit `call:declined` to caller
    - `endCall()`: update status to `ended`, record duration, emit `call:ended` to both parties
    - `relaySignal()`: relay SDP offer/answer and ICE candidates between peers via Socket.IO
    - Handle 30s timeout: emit `call:missed` to both parties, update status to `missed`
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 17.1, 17.2, 17.5_

  - [~] 23.2 TURN credential endpoint
    - Create `GET /api/calls/turn-credentials` that generates short-lived TURN credentials (HMAC-SHA1, 24h TTL) from `TURN_SECRET` env var
    - _Requirements: 16.5, 17.4_

  - [~] 23.3 Frontend WebRTC client
    - Create `packages/frontend/src/services/webrtc.service.ts`
    - `startCall()`: request camera/mic permissions (video calls), create `RTCPeerConnection` with STUN + TURN ICE servers, create offer, send via `webrtc:offer` socket event
    - Handle `webrtc:offer`: create answer, send via `webrtc:answer`
    - Handle `webrtc:ice-candidate`: add to peer connection
    - `toggleMedia()`: mute/unmute audio or video track, emit `call:media-toggle`
    - On ICE failure: automatically use TURN relay (configured in ICE servers list)
    - _Requirements: 16.2, 16.5, 17.2, 17.3, 17.4_

- [~] 24. Checkpoint — Calling and notifications working; run all call and notification tests
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 25. Stories feature
  - [~] 25.1 Implement Story service
    - Create `src/services/story/story.service.ts`
    - `createStory()`: validate media type, set `expiresAt = now + 24h`, persist Story document
    - `getStoriesForUser()`: query stories from user's contacts where `isExpired: false` and `expiresAt > now`
    - `recordView()`: add viewer to `viewers` array if not already present
    - `deleteStory()`: verify requester is author, delete document
    - _Requirements: 20.1, 20.2, 20.3, 20.4_

  - [ ]* 25.2 Write property tests for Story service
    - **Property 30: Story Ownership Deletion** — for any story, deletion by a non-author is rejected with permission-denied
    - _Requirements: 20.4_

  - [~] 25.3 Story REST routes
    - Create `src/routes/story.routes.ts` with POST /stories, GET /stories, GET /stories/:id/viewers, DELETE /stories/:id, POST /stories/:id/view
    - _Requirements: 20.1–20.4_

- [ ] 26. Chat backup and restore
  - [~] 26.1 Implement Backup_Service
    - Create `src/services/backup/backup.service.ts`
    - `createBackup()`: serialize user's full message history to JSON, encrypt with AES-256-GCM (key derived from user password via PBKDF2), upload to S3, store backup metadata in MongoDB
    - `restoreBackup()`: download from S3, decrypt, deserialize, return `ChatHistory`
    - `scheduleBackup()`: store schedule in user settings; cron job checks and triggers backups
    - Retry logic: up to 3 attempts with exponential backoff on upload failure
    - _Requirements: 21.1, 21.2, 21.3, 21.4_

  - [ ]* 26.2 Write property test for Backup_Service
    - **Property 25: Backup Encryption** — for any chat history, backup then restore produces equivalent chat history; stored archive is not plaintext
    - _Requirements: 21.2, 21.3_

- [ ] 27. Admin service and dashboard
  - [~] 27.1 Implement Admin_Service
    - Create `src/services/admin/admin.service.ts`
    - `getDashboardMetrics()`: aggregate active user count (Redis presence keys), message throughput (MongoDB count in last minute), error rates (from logs)
    - `searchUsers()`: query by username, email, or phone number
    - `suspendUser()`: set `isSuspended: true`, invalidate all sessions in Redis, write AuditLog entry
    - `unsuspendUser()`: set `isSuspended: false`, write AuditLog entry
    - `flagMessage()` / `removeMessage()`: update message, write AuditLog entry
    - `getAuditLogs()`: paginated query with filters
    - _Requirements: 25.1, 25.2, 25.3, 25.4, 25.5_

  - [ ]* 27.2 Write property tests for Admin_Service
    - **Property 21: Admin Action Audit Log Completeness** — for any admin action, exactly one AuditLog entry is created with correct fields
    - **Property 22: Admin Suspension Invalidates All Sessions** — for any user with N sessions, suspension invalidates all N sessions
    - _Requirements: 25.3, 25.5_

  - [~] 27.3 Admin REST routes and role middleware
    - Create `src/middleware/requireAdmin.ts` that checks `req.user.role === 'admin'`; return 403 otherwise
    - Create `src/routes/admin.routes.ts` with all admin endpoints
    - _Requirements: 25.1–25.5_

- [~] 28. Checkpoint — Admin dashboard and backup working; run all admin and backup tests
  - Ensure all tests pass, ask the user if questions arise.

- [~] 29. Frontend — Core layout and routing
  - Set up React Router v6 with routes: `/login`, `/register`, `/chat`, `/chat/:conversationId`, `/groups/:groupId`, `/profile`, `/admin`
  - Create `AuthGuard` component that redirects unauthenticated users to `/login`
  - Create `AdminGuard` component for admin-only routes
  - Set up global state with Zustand: `authStore`, `chatStore`, `presenceStore`, `callStore`
  - _Requirements: 2.1, 25.1_

- [~] 30. Frontend — Authentication screens
  - Implement `RegisterPage`: form with username, email/phone, password fields; OTP verification step
  - Implement `LoginPage`: email/password form; Google OAuth button; show lockout message on 5th failure
  - Implement `ForgotPasswordPage` and `ResetPasswordPage`
  - Connect to Auth_Service REST endpoints; store tokens in `httpOnly` cookies (access token) and memory (refresh token)
  - _Requirements: 1.1–1.6, 2.1–2.6, 3.1–3.4_

- [~] 31. Frontend — Chat list and conversation view
  - Implement `ChatList` component: shows pinned conversations at top, then recent conversations sorted by last message time; shows unread count badges
  - Implement `ConversationView` component: message bubbles with delivery status ticks (✓ sent, ✓✓ delivered, blue ✓✓ read), infinite scroll for history, reply-to preview
  - Implement `MessageInput` component: text input, emoji picker button, GIF picker button, media attach button, voice record button, send button
  - Connect to Socket.IO `/chat` namespace for real-time updates
  - _Requirements: 6.1–6.7, 8.1–8.3, 12.1–12.4, 13.3, 14.2_

- [~] 32. Frontend — Group chat UI
  - Implement `CreateGroupModal`: name input, member search and selection
  - Implement `GroupInfoPanel`: member list, admin controls (add/remove member), group name/picture edit
  - Reuse `ConversationView` for group messages
  - _Requirements: 7.1–7.7_

- [~] 33. Frontend — Media sharing UI
  - Implement `MediaPreview` component: shows image/video thumbnail before sending, file name and size for documents
  - Implement `MediaViewer` component: full-screen image/video viewer with download button
  - Implement `VoiceMessagePlayer` component: waveform visualization, play/pause, duration display
  - _Requirements: 10.1–10.6, 11.3_

- [~] 34. Frontend — Voice and video call UI
  - Implement `IncomingCallModal`: shows caller name/avatar, accept/decline buttons
  - Implement `CallScreen` component: video tiles (local + remote), mute/unmute buttons, camera toggle, end call button, call duration timer
  - Connect to Socket.IO `/call` namespace and `webrtc.service.ts`
  - _Requirements: 16.1–16.5, 17.1–17.5_

- [~] 35. Frontend — Presence, notifications, and settings
  - Show online indicator (green dot) and last-seen text in conversation headers and contact list
  - Implement `NotificationSettings` panel: per-conversation mute toggle, sound toggle
  - Implement `PrivacySettings` panel: last-seen visibility, profile picture visibility
  - Implement dark mode toggle in settings; persist preference in localStorage; respect OS preference on first load
  - _Requirements: 9.1–9.4, 15.4, 23.1–23.3_

- [~] 36. Frontend — Stories UI
  - Implement `StoryRing` component on contact avatars in chat list
  - Implement `StoryViewer` component: full-screen story display with progress bar, viewer list for own stories
  - Implement `StoryComposer`: image/video/text story creation with caption input
  - _Requirements: 20.1–20.4_

- [~] 37. Frontend — Admin dashboard
  - Implement `AdminDashboard` page: metrics cards (active users, message throughput, error rate), auto-refresh every 30s
  - Implement `UserManagement` tab: search input, user table with suspend/unsuspend actions
  - Implement `ContentModeration` tab: reported messages list with flag/remove actions
  - Implement `AuditLog` tab: paginated log table with filters
  - _Requirements: 25.1–25.5_

- [~] 38. Checkpoint — Full frontend connected to backend; run all integration tests
  - Ensure all tests pass, ask the user if questions arise.

- [~] 39. 503 Service Unavailable handling
  - Add middleware that checks a Redis `server:at_capacity` flag; if set, return 503 with `Retry-After: 60` header
  - Add health check endpoint `GET /health` that returns 200 when healthy
  - _Requirements: 26.4_

- [~] 40. Config file
  - Create `.kiro/specs/real-time-chat-app/.config.kiro` with spec metadata
  - _Requirements: (workflow)_

- [~] 41. Final checkpoint — All tests pass end-to-end
  - Run full test suite (`npm test` in both packages)
  - Verify all property tests run with ≥ 100 iterations
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests use `fast-check` and must run with ≥ 100 iterations each
- Unit tests use `Jest` + `supertest` for REST and `socket.io-client` for WebSocket integration tests
- All property tests include a comment: `// Feature: real-time-chat-app, Property N: <property_text>`
- The Encryption_Service (task 20) runs entirely on the client; no server-side decryption is ever implemented
- TURN server credentials must be configured in environment before calling features work in production
