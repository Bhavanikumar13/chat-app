import { openDB, IDBPDatabase } from 'idb';

const DB_NAME = 'chat-crypto-db';
const DB_VERSION = 1;
const STORE_NAME = 'keys';
const PRIVATE_KEY_ID = 'user-private-key';

async function getDB(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
}

/**
 * Generate an RSA-OAEP 2048-bit key pair using the Web Crypto API.
 */
export async function generateKeyPair(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true, // extractable
    ['encrypt', 'decrypt'],
  );
}

/**
 * Export a public key as a base64-encoded SPKI string.
 */
export async function exportPublicKey(key: CryptoKey): Promise<string> {
  const exported = await crypto.subtle.exportKey('spki', key);
  const bytes = new Uint8Array(exported);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

/**
 * Import a public key from a base64-encoded SPKI string.
 */
export async function importPublicKey(base64: string): Promise<CryptoKey> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return crypto.subtle.importKey(
    'spki',
    bytes.buffer,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    true,
    ['encrypt'],
  );
}

/**
 * Hybrid encryption: AES-GCM-256 for the message, RSA-OAEP for the AES key.
 * Returns a base64-encoded combined payload: [encryptedKeyLength (4 bytes)] + [encryptedKey] + [iv (12 bytes)] + [encryptedMessage]
 */
export async function encryptMessage(
  plaintext: string,
  recipientPublicKeyBase64: string,
): Promise<string> {
  const recipientPublicKey = await importPublicKey(recipientPublicKeyBase64);

  // Generate a one-time AES-GCM-256 key
  const aesKey = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  );

  // Encrypt the message with AES-GCM
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encodedMessage = new TextEncoder().encode(plaintext);
  const encryptedMessage = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encodedMessage,
  );

  // Export and encrypt the AES key with the recipient's RSA public key
  const rawAesKey = await crypto.subtle.exportKey('raw', aesKey);
  const encryptedAesKey = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    recipientPublicKey,
    rawAesKey,
  );

  // Combine: [4-byte key length][encrypted AES key][12-byte IV][encrypted message]
  const keyLengthBuffer = new ArrayBuffer(4);
  new DataView(keyLengthBuffer).setUint32(0, encryptedAesKey.byteLength, false);

  const combined = new Uint8Array(
    4 + encryptedAesKey.byteLength + 12 + encryptedMessage.byteLength,
  );
  combined.set(new Uint8Array(keyLengthBuffer), 0);
  combined.set(new Uint8Array(encryptedAesKey), 4);
  combined.set(iv, 4 + encryptedAesKey.byteLength);
  combined.set(new Uint8Array(encryptedMessage), 4 + encryptedAesKey.byteLength + 12);

  let binary = '';
  combined.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

/**
 * Decrypt a hybrid-encrypted message using the recipient's RSA private key.
 */
export async function decryptMessage(
  ciphertext: string,
  privateKey: CryptoKey,
): Promise<string> {
  const binary = atob(ciphertext);
  const combined = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    combined[i] = binary.charCodeAt(i);
  }

  // Parse the combined payload
  const keyLength = new DataView(combined.buffer).getUint32(0, false);
  const encryptedAesKey = combined.slice(4, 4 + keyLength);
  const iv = combined.slice(4 + keyLength, 4 + keyLength + 12);
  const encryptedMessage = combined.slice(4 + keyLength + 12);

  // Decrypt the AES key with the RSA private key
  const rawAesKey = await crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    privateKey,
    encryptedAesKey,
  );

  // Import the AES key
  const aesKey = await crypto.subtle.importKey(
    'raw',
    rawAesKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );

  // Decrypt the message
  const decryptedMessage = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encryptedMessage,
  );

  return new TextDecoder().decode(decryptedMessage);
}

/**
 * Store the private key in IndexedDB.
 */
export async function storePrivateKey(key: CryptoKey): Promise<void> {
  const db = await getDB();
  await db.put(STORE_NAME, key, PRIVATE_KEY_ID);
}

/**
 * Load the private key from IndexedDB.
 */
export async function loadPrivateKey(): Promise<CryptoKey | null> {
  const db = await getDB();
  const key = await db.get(STORE_NAME, PRIVATE_KEY_ID);
  return key ?? null;
}
