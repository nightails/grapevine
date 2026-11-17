import { D1Database } from '@cloudflare/workers-types';
import { UserQueries, SessionQueries } from '../db';

// Pepper - should be set via environment variable in production
const PEPPER = 'change-this-to-a-random-secret-in-production';

// PBKDF2 settings - OWASP recommends at least 600,000 iterations
const PBKDF2_ITERATIONS = 600000;
const SALT_LENGTH = 16;
const HASH_LENGTH = 32;

// Generate a random salt
function generateSalt(): Uint8Array {
  const salt = new Uint8Array(SALT_LENGTH);
  crypto.getRandomValues(salt);
  return salt;
}

// Convert Uint8Array to base64 string
function uint8ArrayToBase64(array: Uint8Array): string {
  return btoa(String.fromCharCode(...array));
}

// Convert base64 string to Uint8Array
function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Hash a password using PBKDF2 with HMAC-SHA256
export async function hashPassword(password: string): Promise<string> {
  const salt = generateSalt();
  const saltBase64 = uint8ArrayToBase64(salt);

  // Apply pepper using HMAC
  const pepperKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(PEPPER),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const pepperedPassword = await crypto.subtle.sign(
    'HMAC',
    pepperKey,
    new TextEncoder().encode(password)
  );

  // Derive key using PBKDF2
  const key = await crypto.subtle.importKey(
    'raw',
    pepperedPassword,
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const hashBuffer = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    key,
    HASH_LENGTH * 8
  );

  const hashBase64 = uint8ArrayToBase64(new Uint8Array(hashBuffer));
  // Store as: salt:hash:iterations
  return `${saltBase64}:${hashBase64}:${PBKDF2_ITERATIONS}`;
}

// Verify a password against a stored hash
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 3) {
    return false;
  }

  const [saltBase64, hashBase64, iterationsStr] = parts;
  const iterations = parseInt(iterationsStr, 10);
  const salt = base64ToUint8Array(saltBase64);
  const expectedHash = base64ToUint8Array(hashBase64);

  // Apply pepper using HMAC
  const pepperKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(PEPPER),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const pepperedPassword = await crypto.subtle.sign(
    'HMAC',
    pepperKey,
    new TextEncoder().encode(password)
  );

  // Derive key using PBKDF2
  const key = await crypto.subtle.importKey(
    'raw',
    pepperedPassword,
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const hashBuffer = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    key,
    HASH_LENGTH * 8
  );

  const computedHash = new Uint8Array(hashBuffer);

  // Timing-safe comparison
  return constantTimeCompare(computedHash, expectedHash);
}

// Timing-safe string comparison
function constantTimeCompare(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a[i] ^ b[i];
  }

  return result === 0;
}

// Generate a random session token
export function generateSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return uint8ArrayToBase64(bytes);
}

// Create a new session
export async function createSession(
  db: D1Database, userId: string
): Promise<string> {
  const sessionQueries = new SessionQueries(db);
  const token = generateSessionToken();
  const sessionId = crypto.randomUUID();
  const now = new Date().toISOString();
  // Session expires in 7 days
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  await sessionQueries.addSession(sessionId, userId, now, expiresAt);
  return sessionId;
}

// Validate a session and return the user ID
export async function validateSession(
  db: D1Database, sessionId: string
): Promise<string | null> {
  const sessionQueries = new SessionQueries(db);
  const session = await sessionQueries.getSessionById(sessionId);

  if (!session) {
    return null;
  }

  // Check if session is expired
  const expiresAt = new Date(session.expires_at);
  if (expiresAt < new Date()) {
    await sessionQueries.removeSessionById(sessionId);
    return null;
  }

  return session.user_id;
}

// Delete a session
export async function deleteSession(db: D1Database, sessionId: string): Promise<void> {
  const sessionQueries = new SessionQueries(db);
  await sessionQueries.removeSessionById(sessionId);
}
