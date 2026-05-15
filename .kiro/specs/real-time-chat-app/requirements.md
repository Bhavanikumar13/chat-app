# Requirements Document

## Introduction

The Real-Time Chat Application System is a modern instant messaging platform inspired by applications like WhatsApp and Telegram. The system enables users to communicate instantly through text messages, voice notes, images, videos, documents, and group conversations using secure and scalable technologies.

The platform addresses common shortcomings of existing communication systems — including delayed message delivery, poor cross-device synchronization, insecure communication, inefficient media handling, and limited scalability — by providing a robust, real-time, and secure messaging infrastructure.

Core capabilities include: real-time one-to-one and group messaging, multimedia sharing, user presence tracking, push notifications, end-to-end encryption, voice and video calling via WebRTC, multi-device synchronization, and an administrative monitoring dashboard.

---

## Glossary

- **System**: The Real-Time Chat Application System as a whole.
- **Client**: The frontend application running in the user's browser or mobile device.
- **Server**: The Node.js/Express.js backend application.
- **Auth_Service**: The component responsible for user authentication, JWT issuance, and session management.
- **Socket_Service**: The WebSocket/Socket.IO component responsible for real-time bidirectional communication.
- **Message_Service**: The component responsible for storing, retrieving, and delivering messages.
- **Media_Service**: The component responsible for uploading, validating, and serving media files via cloud storage.
- **Notification_Service**: The component responsible for delivering push notifications and in-app alerts.
- **Presence_Service**: The component responsible for tracking and broadcasting user online/offline status and last-seen timestamps.
- **Group_Service**: The component responsible for group creation, membership management, and group messaging.
- **Encryption_Service**: The component responsible for client-side end-to-end encryption and decryption of messages.
- **Backup_Service**: The component responsible for scheduled encrypted cloud backups and restoration of chat history.
- **Call_Service**: The component responsible for WebRTC-based voice and video call signaling and session management.
- **Admin_Service**: The component responsible for administrative monitoring, user management, and spam control.
- **User**: A registered and authenticated person using the System.
- **Session**: An authenticated period of use identified by a valid JWT token.
- **Message**: A unit of communication sent from one User to another User or Group.
- **Group**: A named collection of two or more Users who share a common chat channel.
- **Media**: Any non-text content including images, videos, audio files, documents, GIFs, and voice messages.
- **Presence**: The online/offline state and last-seen timestamp of a User.
- **OTP**: A one-time password used for identity verification during registration or password reset.
- **JWT**: A JSON Web Token used to authenticate API requests and Socket connections.
- **WebRTC**: Web Real-Time Communication protocol used for peer-to-peer voice and video calls.
- **E2EE**: End-to-End Encryption, where messages are encrypted on the sender's Client and decrypted only on the recipient's Client.
- **Story**: A temporary media post visible to contacts for 24 hours.
- **Delivery_Status**: The state of a Message — Sent (single tick), Delivered (double tick), or Read (blue tick).

---

## Requirements

### Requirement 1: User Registration

**User Story:** As a new visitor, I want to register an account with my phone number or email, so that I can access the chat platform securely.

#### Acceptance Criteria

1. WHEN a registration request is submitted with a valid email address or phone number, username, and password, THE Auth_Service SHALL create a new User account and send an OTP to the provided contact.
2. WHEN an OTP is submitted within 10 minutes of issuance, THE Auth_Service SHALL verify the OTP and activate the User account.
3. IF an OTP is submitted after 10 minutes of issuance, THEN THE Auth_Service SHALL reject the OTP and return an error message indicating expiry.
4. IF a registration request is submitted with an email address or phone number already associated with an existing account, THEN THE Auth_Service SHALL reject the request and return a duplicate-account error.
5. IF a registration request is submitted with a password shorter than 8 characters or missing required fields, THEN THE Auth_Service SHALL reject the request and return a descriptive validation error identifying each invalid field.
6. THE Auth_Service SHALL store passwords as bcrypt hashes with a minimum cost factor of 12; plaintext passwords SHALL NOT be persisted.

---

### Requirement 2: User Login and Session Management

**User Story:** As a registered User, I want to log in securely and maintain my session, so that I can access my chats without re-authenticating on every request.

#### Acceptance Criteria

1. WHEN a login request is submitted with valid credentials, THE Auth_Service SHALL issue a signed JWT access token with a 15-minute expiry and a refresh token with a 7-day expiry.
2. WHEN a valid refresh token is submitted, THE Auth_Service SHALL issue a new JWT access token without requiring the User to re-enter credentials.
3. IF a login request is submitted with incorrect credentials five consecutive times within 15 minutes, THEN THE Auth_Service SHALL lock the account for 30 minutes and notify the User via email or SMS.
4. WHEN a User logs out, THE Auth_Service SHALL invalidate the current JWT and refresh token and close the associated Socket_Service connection.
5. IF a JWT is submitted that has expired or been invalidated, THEN THE Auth_Service SHALL reject the request and return a 401 Unauthorized response.
6. THE Auth_Service SHALL support OAuth 2.0 login via Google and other configured providers, creating a new User account on first OAuth login if no matching account exists.

---

### Requirement 3: Forgot Password and Password Reset

**User Story:** As a User who has forgotten my password, I want to reset it securely, so that I can regain access to my account.

#### Acceptance Criteria

1. WHEN a password-reset request is submitted with a registered email address or phone number, THE Auth_Service SHALL send a password-reset OTP or link valid for 15 minutes.
2. WHEN a valid reset OTP or link is submitted along with a new password meeting complexity requirements, THE Auth_Service SHALL update the stored password hash and invalidate all existing sessions for that User.
3. IF a password-reset OTP or link is submitted after its 15-minute validity window, THEN THE Auth_Service SHALL reject the request and return an expiry error.
4. IF a new password submitted during reset is shorter than 8 characters or identical to the current password, THEN THE Auth_Service SHALL reject the update and return a descriptive validation error.

---

### Requirement 4: User Profile Management

**User Story:** As a User, I want to manage my profile information and picture, so that my contacts can identify me and I can express my identity.

#### Acceptance Criteria

1. WHEN a User submits a profile update with a new display name, bio, or status text, THE Server SHALL persist the changes and return the updated profile.
2. WHEN a User uploads a profile picture as a JPEG, PNG, or WebP file not exceeding 5 MB, THE Media_Service SHALL upload the file to cloud storage and update the User's profile picture URL.
3. IF a profile picture upload exceeds 5 MB or is not a supported image format, THEN THE Media_Service SHALL reject the upload and return a descriptive error.
4. THE Server SHALL make updated profile information available to the User's contacts within 5 seconds of a successful update.
5. WHEN a User updates account settings such as notification preferences or privacy controls, THE Server SHALL persist the settings and apply them immediately to subsequent interactions.

---

### Requirement 5: User Search and Discovery

**User Story:** As a User, I want to search for other users by username or phone number, so that I can start new conversations.

#### Acceptance Criteria

1. WHEN a search query of at least 2 characters is submitted, THE Server SHALL return a list of matching Users within 500 ms, ordered by relevance.
2. THE Server SHALL exclude Users who have blocked the searching User from search results.
3. WHERE a User has configured a private profile, THE Server SHALL omit that User's phone number from search results while still returning the username and profile picture.

---

### Requirement 6: One-to-One Real-Time Messaging

**User Story:** As a User, I want to send and receive text messages instantly in a private conversation, so that I can communicate with individual contacts in real time.

#### Acceptance Criteria

1. WHEN a User sends a text message to another User, THE Socket_Service SHALL deliver the message to the recipient's active Client within 200 ms under normal network conditions.
2. WHEN a message is successfully received by the Server, THE Message_Service SHALL persist the message to the database and update the Delivery_Status to Sent.
3. WHEN the recipient's Client acknowledges receipt of a message, THE Message_Service SHALL update the Delivery_Status to Delivered and notify the sender's Client.
4. WHEN the recipient opens and views a message, THE Message_Service SHALL update the Delivery_Status to Read and notify the sender's Client.
5. IF the recipient is offline when a message is sent, THEN THE Message_Service SHALL queue the message and deliver it via the Socket_Service within 5 seconds of the recipient reconnecting.
6. IF the sender's network connection is interrupted during message transmission, THEN THE Client SHALL retry delivery up to 3 times with exponential backoff before displaying a delivery-failure indicator.
7. THE Message_Service SHALL support messages containing plain text up to 4,096 characters in length.

---

### Requirement 7: Group Chat

**User Story:** As a User, I want to create and participate in group conversations, so that I can communicate with multiple people simultaneously.

#### Acceptance Criteria

1. WHEN a User creates a group with a name and an initial member list of at least one other User, THE Group_Service SHALL create the group, assign the creator as admin, and notify all initial members via the Socket_Service.
2. WHEN a group admin adds a member to a group, THE Group_Service SHALL add the User to the group and broadcast a join notification to all existing group members.
3. WHEN a group admin removes a member from a group, THE Group_Service SHALL remove the User and broadcast a removal notification to all remaining group members.
4. WHEN a User sends a message to a group, THE Socket_Service SHALL deliver the message to all online group members within 200 ms and queue delivery for offline members.
5. THE Group_Service SHALL support groups with up to 1,000 members.
6. IF a non-admin User attempts to add or remove members, THEN THE Group_Service SHALL reject the operation and return a permission-denied error.
7. WHEN a group admin updates the group name or group picture, THE Group_Service SHALL persist the change and broadcast the update to all group members within 5 seconds.

---

### Requirement 8: Typing Indicators

**User Story:** As a User, I want to see when the other person is typing, so that I know a response is being composed.

#### Acceptance Criteria

1. WHEN a User begins typing in a chat input field, THE Socket_Service SHALL broadcast a typing-started event to the other participants in that conversation within 100 ms.
2. WHEN a User stops typing for more than 3 seconds or sends a message, THE Socket_Service SHALL broadcast a typing-stopped event to the other participants.
3. THE Client SHALL display a typing indicator to recipients only while a typing-started event is active and no typing-stopped event has been received.

---

### Requirement 9: Online/Offline Presence and Last Seen

**User Story:** As a User, I want to see whether my contacts are online or when they were last active, so that I can gauge their availability.

#### Acceptance Criteria

1. WHEN a User establishes a Socket_Service connection, THE Presence_Service SHALL mark the User as online and broadcast the status change to the User's contacts within 1 second.
2. WHEN a User's Socket_Service connection is closed, THE Presence_Service SHALL mark the User as offline, record the last-seen timestamp, and broadcast the status change to the User's contacts within 1 second.
3. WHERE a User has disabled last-seen visibility in privacy settings, THE Presence_Service SHALL not expose the last-seen timestamp to other Users.
4. THE Presence_Service SHALL update the last-seen timestamp at most once every 30 seconds during an active session to reduce database write frequency.

---

### Requirement 10: Media Sharing

**User Story:** As a User, I want to share images, videos, documents, and other files in conversations, so that I can communicate beyond plain text.

#### Acceptance Criteria

1. WHEN a User uploads a media file of a supported type (JPEG, PNG, WebP, GIF, MP4, MOV, MP3, AAC, PDF, DOCX) not exceeding the per-type size limit, THE Media_Service SHALL upload the file to cloud storage and return a delivery URL within 10 seconds.
2. THE Media_Service SHALL enforce the following per-type size limits: images up to 16 MB, videos up to 100 MB, audio files up to 16 MB, documents up to 100 MB.
3. IF a file upload exceeds the applicable size limit or is of an unsupported type, THEN THE Media_Service SHALL reject the upload and return a descriptive error identifying the violation.
4. WHEN a media URL is included in a message, THE Message_Service SHALL deliver the message with the URL to recipients via the Socket_Service using the same delivery guarantees as text messages.
5. THE Media_Service SHALL generate thumbnail previews for uploaded images and videos and include the thumbnail URL in the message payload.
6. THE Media_Service SHALL validate uploaded files for malware using a configured scanning service before making them available for delivery.

---

### Requirement 11: Voice Messages

**User Story:** As a User, I want to record and send voice messages, so that I can communicate hands-free or convey tone more naturally.

#### Acceptance Criteria

1. WHEN a User records a voice message and submits it, THE Client SHALL encode the audio as an AAC or OGG file and submit it to the Media_Service.
2. WHEN a voice message file not exceeding 16 MB is received, THE Media_Service SHALL upload it to cloud storage and return a delivery URL.
3. WHEN a voice message URL is delivered to a recipient, THE Client SHALL display a playback control showing the audio duration and a play/pause button.
4. IF a voice message recording exceeds 5 minutes in duration, THEN THE Client SHALL stop recording and notify the User that the maximum duration has been reached.

---

### Requirement 12: Emoji and GIF Support

**User Story:** As a User, I want to include emojis and GIFs in my messages, so that I can express reactions and emotions visually.

#### Acceptance Criteria

1. THE Client SHALL provide an emoji picker panel containing the full Unicode emoji set, accessible from the message composition area.
2. WHEN a User selects an emoji from the picker, THE Client SHALL insert the corresponding Unicode character into the message input field.
3. WHEN a User searches for a GIF using a keyword, THE Client SHALL query the configured GIF provider and display matching results within 2 seconds.
4. WHEN a User selects a GIF, THE Client SHALL include the GIF URL in the message and THE Message_Service SHALL deliver it to recipients as a media message.

---

### Requirement 13: Message Reactions

**User Story:** As a User, I want to react to messages with emoji, so that I can respond quickly without sending a full reply.

#### Acceptance Criteria

1. WHEN a User selects a reaction emoji for a message, THE Message_Service SHALL record the reaction associated with the User and message ID and broadcast the update to all conversation participants via the Socket_Service within 200 ms.
2. WHEN a User removes a reaction, THE Message_Service SHALL delete the reaction record and broadcast the removal to all conversation participants.
3. THE Client SHALL display the count of each distinct reaction emoji below the associated message.

---

### Requirement 14: Message Deletion

**User Story:** As a User, I want to delete messages I have sent, so that I can correct mistakes or remove content I no longer want visible.

#### Acceptance Criteria

1. WHEN a User requests deletion of a sent message within 60 minutes of sending, THE Message_Service SHALL mark the message as deleted for all participants and broadcast a deletion event to all active Clients in the conversation.
2. WHEN a message is deleted for all participants, THE Client SHALL replace the message content with a "This message was deleted" placeholder.
3. IF a User requests deletion of a message sent more than 60 minutes ago, THEN THE Message_Service SHALL only delete the message for the requesting User's view, leaving it visible to other participants.
4. WHEN a User deletes a message for themselves only, THE Message_Service SHALL mark the message as hidden for that User without broadcasting to other participants.

---

### Requirement 15: Push Notifications

**User Story:** As a User, I want to receive push notifications for new messages and mentions, so that I am alerted even when the application is not in the foreground.

#### Acceptance Criteria

1. WHEN a new message is delivered to a User who is not actively viewing the relevant conversation, THE Notification_Service SHALL send a push notification to all registered devices of that User within 5 seconds.
2. WHEN a User is mentioned in a group message using the @username syntax, THE Notification_Service SHALL send a mention notification to that User regardless of the User's mute settings for the group.
3. WHERE a User has muted a conversation, THE Notification_Service SHALL suppress push notifications for that conversation except for direct @mentions.
4. THE Notification_Service SHALL support sound notifications configurable per conversation by the User.
5. IF a push notification delivery attempt fails, THEN THE Notification_Service SHALL retry delivery up to 3 times with exponential backoff before discarding the notification.

---

### Requirement 16: Voice Calling

**User Story:** As a User, I want to make voice calls to my contacts, so that I can have real-time audio conversations.

#### Acceptance Criteria

1. WHEN a User initiates a voice call to a contact, THE Call_Service SHALL send a call-invitation signal to the recipient via the Socket_Service within 500 ms.
2. WHEN the recipient accepts the call, THE Call_Service SHALL establish a WebRTC peer-to-peer audio session between the two Clients.
3. WHEN the recipient declines the call or does not respond within 30 seconds, THE Call_Service SHALL terminate the call-invitation signal and notify the caller.
4. WHEN either participant ends the call, THE Call_Service SHALL close the WebRTC session and record the call duration.
5. IF the WebRTC peer-to-peer connection cannot be established, THEN THE Call_Service SHALL fall back to a TURN relay server to route audio.

---

### Requirement 17: Video Calling

**User Story:** As a User, I want to make video calls to my contacts, so that I can have face-to-face conversations remotely.

#### Acceptance Criteria

1. WHEN a User initiates a video call, THE Call_Service SHALL request camera and microphone permissions from the Client before sending the call-invitation signal.
2. WHEN both participants have accepted and permissions are granted, THE Call_Service SHALL establish a WebRTC peer-to-peer audio and video session.
3. WHEN a participant toggles the camera or microphone off during a call, THE Client SHALL mute the respective media track and notify the other participant via the Socket_Service within 200 ms.
4. IF the WebRTC peer-to-peer connection cannot be established for video, THEN THE Call_Service SHALL fall back to a TURN relay server.
5. WHEN a video call ends, THE Call_Service SHALL close the WebRTC session and record the call duration and media types used.

---

### Requirement 18: End-to-End Encryption

**User Story:** As a User, I want my messages to be end-to-end encrypted, so that only the intended recipients can read them.

#### Acceptance Criteria

1. THE Encryption_Service SHALL generate a unique asymmetric key pair for each User on account creation and store the private key encrypted on the Client only.
2. WHEN a User sends a message with E2EE enabled, THE Encryption_Service SHALL encrypt the message payload on the sender's Client using the recipient's public key before transmission.
3. WHEN an encrypted message is received, THE Encryption_Service SHALL decrypt the payload on the recipient's Client using the recipient's private key.
4. THE Server SHALL store only the encrypted ciphertext of E2EE messages; plaintext message content SHALL NOT be persisted on the Server.
5. IF the recipient's public key is unavailable at send time, THEN THE Encryption_Service SHALL queue the message and retry encryption and delivery once the public key is retrieved.

---

### Requirement 19: Multi-Device Synchronization

**User Story:** As a User, I want my chat history and state to be synchronized across all my logged-in devices, so that I have a consistent experience regardless of which device I use.

#### Acceptance Criteria

1. WHEN a User logs in on a new device, THE Server SHALL deliver the User's full message history for all conversations to the new Client within 30 seconds.
2. WHEN a message is sent or received on one device, THE Socket_Service SHALL synchronize the message to all other active Clients of the same User within 1 second.
3. WHEN a message is marked as read on one device, THE Message_Service SHALL propagate the Read status to all other active Clients of the same User within 1 second.
4. THE Server SHALL support up to 5 simultaneously active Sessions per User.

---

### Requirement 20: Status and Story Feature

**User Story:** As a User, I want to post temporary media statuses visible to my contacts for 24 hours, so that I can share moments without permanent posts.

#### Acceptance Criteria

1. WHEN a User posts a Story containing an image, video, or text with optional caption, THE Server SHALL store the Story and make it visible to the User's contacts.
2. WHEN a Story has been posted for 24 hours, THE Server SHALL automatically remove it from visibility and mark it as expired.
3. WHEN a contact views a User's Story, THE Server SHALL record the view and make the viewer list available to the Story author.
4. THE Server SHALL allow a User to delete their own Story at any time before the 24-hour expiry.

---

### Requirement 21: Chat Backup and Restore

**User Story:** As a User, I want my chat history to be backed up to the cloud, so that I can restore it when switching devices or reinstalling the application.

#### Acceptance Criteria

1. WHEN a scheduled backup interval is reached or a User manually triggers a backup, THE Backup_Service SHALL encrypt the User's full chat history and upload it to cloud storage.
2. WHEN a User initiates a restore on a new or reinstalled Client, THE Backup_Service SHALL download and decrypt the most recent backup and load the chat history into the Client.
3. THE Backup_Service SHALL encrypt backup archives using AES-256 before uploading to cloud storage.
4. IF a backup upload fails, THEN THE Backup_Service SHALL retry up to 3 times with exponential backoff and notify the User if all retries fail.

---

### Requirement 22: Chat Organization (Pin, Archive, Search)

**User Story:** As a User, I want to pin important chats, archive inactive ones, and search through message history, so that I can manage my conversations efficiently.

#### Acceptance Criteria

1. WHEN a User pins a conversation, THE Client SHALL display that conversation at the top of the chat list persistently across sessions.
2. THE Server SHALL support up to 3 pinned conversations per User.
3. WHEN a User archives a conversation, THE Server SHALL move it to an archived section and suppress new-message notifications for that conversation unless the User is directly mentioned.
4. WHEN a User submits a search query of at least 2 characters against message history, THE Message_Service SHALL return matching messages ranked by recency within 1 second.

---

### Requirement 23: Dark Mode

**User Story:** As a User, I want to switch between light and dark display modes, so that I can reduce eye strain in low-light environments.

#### Acceptance Criteria

1. THE Client SHALL provide a toggle to switch between light mode and dark mode.
2. WHEN a User selects a display mode, THE Client SHALL apply the selected theme immediately without requiring a page reload and persist the preference across sessions.
3. WHERE the operating system reports a preferred color scheme, THE Client SHALL default to that scheme on first launch if the User has not previously set a preference.

---

### Requirement 24: Security and Input Validation

**User Story:** As a system operator, I want all inputs validated and API access secured, so that the System is protected against common attacks and unauthorized access.

#### Acceptance Criteria

1. THE Server SHALL validate all incoming API request payloads against defined schemas and reject requests with unexpected or malformed fields with a 400 Bad Request response.
2. THE Server SHALL enforce JWT authentication on all API endpoints except registration, login, and password-reset initiation.
3. THE Server SHALL enforce rate limiting of 100 requests per minute per authenticated User and 20 requests per minute per unauthenticated IP address; requests exceeding these limits SHALL receive a 429 Too Many Requests response.
4. THE Server SHALL sanitize all text inputs to prevent XSS and injection attacks before persisting or broadcasting content.
5. THE Server SHALL enforce HTTPS for all Client-Server communication; unencrypted HTTP requests SHALL be redirected to HTTPS.
6. IF a User account exhibits automated or spam-like behavior exceeding 50 messages per minute, THEN THE Server SHALL temporarily suspend message sending for that account for 5 minutes and log the event.

---

### Requirement 25: Admin Monitoring Dashboard

**User Story:** As a system administrator, I want a monitoring dashboard to manage users and review system activity, so that I can maintain platform health and enforce policies.

#### Acceptance Criteria

1. WHEN an administrator logs in with admin credentials, THE Admin_Service SHALL provide access to a dashboard displaying active user count, message throughput, and system error rates updated at most every 30 seconds.
2. THE Admin_Service SHALL allow an administrator to search for a User by username, email, or phone number and view the User's account status and registration details.
3. WHEN an administrator suspends a User account, THE Admin_Service SHALL immediately invalidate all active Sessions for that User and prevent new logins until the suspension is lifted.
4. THE Admin_Service SHALL allow an administrator to flag and remove reported messages that violate platform policies.
5. THE Admin_Service SHALL log all administrative actions with the acting administrator's identity, timestamp, and action details, and retain these logs for a minimum of 90 days.

---

### Requirement 26: Scalable Real-Time Communication Infrastructure

**User Story:** As a system operator, I want the backend to scale horizontally to handle high traffic, so that the System remains responsive under load.

#### Acceptance Criteria

1. THE Socket_Service SHALL support at least 10,000 concurrent WebSocket connections per server instance.
2. WHEN the number of concurrent connections exceeds the capacity of a single instance, THE System SHALL distribute connections across additional instances using a load balancer without disrupting active sessions.
3. THE Message_Service SHALL persist messages to the database within 500 ms of receipt to prevent data loss during instance failures.
4. THE Server SHALL return a 503 Service Unavailable response with a Retry-After header when all instances are at capacity, rather than dropping connections silently.

---

### Requirement 27: Message and Media Serialization (Round-Trip Integrity)

**User Story:** As a developer, I want message and media payloads to be correctly serialized and deserialized, so that no data is lost or corrupted in transit.

#### Acceptance Criteria

1. THE Message_Service SHALL serialize outgoing message payloads to JSON conforming to the defined Message schema before transmission.
2. THE Message_Service SHALL deserialize incoming JSON payloads and validate them against the Message schema before processing.
3. IF an incoming payload does not conform to the Message schema, THEN THE Message_Service SHALL reject it with a 400 Bad Request response and log the validation failure.
4. FOR ALL valid Message objects, serializing then deserializing SHALL produce an object equivalent to the original (round-trip property).
5. THE Media_Service SHALL serialize media metadata (file name, MIME type, size, cloud URL, thumbnail URL) to JSON conforming to the defined Media schema before including it in message payloads.
6. FOR ALL valid Media metadata objects, serializing then deserializing SHALL produce an object equivalent to the original (round-trip property).
