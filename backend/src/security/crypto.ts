import { WorkspaceRole } from "@prisma/client";
import crypto from "node:crypto";

const TOKEN_PREFIX = "meta";
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const SCYRPT_KEY_LEN = 64;

type KeyPurpose = "session" | "channel-token" | "oauth-state";

export interface SessionTokenPayload {
  uid: string; // User Id
  wid: string; // Active Workspace ID
  role: WorkspaceRole; // OWNER | ADMIN | AGENT
  tv: number; // User.tokenVersion
  iat: number; // Issued At
  exp: number; // Expires At
}

export interface OAuthStatePayload {
  uid: string;
  wid: string;
  channel: "instagram" | "facebook";
  nonce: string;
  exp: number;
}

function getMasterSecretBuffer(): Buffer {
  const secret = process.env.APP_MASTER_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error(
      "APP_MASTER_SECRET must be set in environment (at least 32 characters; 64 hex characters recommended)",
    );
  }
  return Buffer.from(secret, "utf8");
}

// Derive an independent 256-bit key per purpose using HKDF-SHA256
function deriveKey(purpose: KeyPurpose): Buffer {
  const ikm = getMasterSecretBuffer();
  const raw = crypto.hkdfSync(
    "sha256",
    ikm,
    Buffer.from("meta-hkdf-salt-v1", "utf8"),
    Buffer.from(`meta-${purpose}-v1`, "utf8"),
    32,
  );
  return Buffer.from(raw);
}

// Core AES-256-GCM AEAD encryptor -> "hc1.<iv>.<ciphertext>.<authTag>"
function encryptAesGcm(plaintext: string, purpose: KeyPurpose): string {
  const key = deriveKey(purpose);
  const iv = crypto.randomBytes(IV_BYTES);
  const aad = Buffer.from(`${TOKEN_PREFIX}:${purpose}`, "utf8");

  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv, {
    authTagLength: AUTH_TAG_BYTES,
  });
  cipher.setAAD(aad);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    TOKEN_PREFIX,
    iv.toString("base64url"),
    encrypted.toString("base64url"),
    authTag.toString("base64url"),
  ].join(".");
}

// Core AES-256-GCM AEAD decryptor => returns null on ANY tampering or wrong purpose
function decryptAesGcm(token: string, purpose: KeyPurpose): string | null {
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== TOKEN_PREFIX) {
    return null;
  }

  try {
    const iv = Buffer.from(parts[1], "base64url");
    const ciphertext = Buffer.from(parts[2], "base64url");
    const authTag = Buffer.from(parts[3], "base64url");

    if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES) {
      return null;
    }

    const key = deriveKey(purpose);
    const aad = Buffer.from(`${TOKEN_PREFIX}:${purpose}`, "utf8");

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv, {
      authTagLength: AUTH_TAG_BYTES,
    });
    decipher.setAAD(aad);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);

    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

// ---------- 1. Custom Encrypted Session Tokens ----------

const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export function createSessionToken(input: {
  userId: string;
  workspaceId: string;
  role: WorkspaceRole;
  tokenVersion: number;
}): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionTokenPayload = {
    uid: input.userId,
    wid: input.workspaceId,
    role: input.role,
    tv: input.tokenVersion,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };
  return encryptAesGcm(JSON.stringify(payload), "session");
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  const raw = decryptAesGcm(token, "session");
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<SessionTokenPayload>;
    const now = Math.floor(Date.now() / 1000);

    if (
      typeof parsed.uid !== "string" ||
      typeof parsed.wid !== "string" ||
      typeof parsed.tv !== "number" ||
      typeof parsed.role !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= now
    ) {
      return null;
    }

    return parsed as SessionTokenPayload;
  } catch {
    return null;
  }
}

// ---------- 2. Encrypted Meta Channel Tokens (At-Rest in Postgres) ----------

export function encryptChannelToken(rawMetaToken: string): string {
  return encryptAesGcm(rawMetaToken, "channel-token");
}

export function decryptChannelToken(encryptedToken: string): string | null {
  return decryptAesGcm(encryptedToken, "channel-token");
}

// ---------- 3. Encrypted OAuth CSRF State (10-min TTL) ----------

const OAUTH_STATE_TTL_SECONDS = 60 * 10;

export function createOAuthState(input: {
  userId: string;
  workspaceId: string;
  channel: "instagram" | "facebook";
}): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: OAuthStatePayload = {
    uid: input.userId,
    wid: input.workspaceId,
    channel: input.channel,
    nonce: crypto.randomBytes(16).toString("hex"),
    exp: now + OAUTH_STATE_TTL_SECONDS,
  };
  return encryptAesGcm(JSON.stringify(payload), "oauth-state");
}

export function verifyOAuthState(state: string): OAuthStatePayload | null {
  const raw = decryptAesGcm(state, "oauth-state");
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<OAuthStatePayload>;
    const now = Math.floor(Date.now() / 1000);
    if (
      typeof parsed.uid !== "string" ||
      typeof parsed.wid !== "string" ||
      (parsed.channel !== "facebook" && parsed.channel !== "instagram") ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= now
    ) {
      return null;
    }
    return parsed as OAuthStatePayload;
  } catch {
    return null;
  }
}

// ---------- 4. Password Hashing (scrypt + constant-time comparison) ----------

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      SCYRPT_KEY_LEN,
      { N: 16384, r: 8, p: 1 },
      (err, deriveKey) => {
        if (err) reject(err);
        else resolve(deriveKey);
      },
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const derivedKey = await scryptAsync(password, salt);
  return `scrypt$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }

  try {
    const salt = Buffer.from(parts[1], "hex");
    const expectedKey = Buffer.from(parts[2], "hex");
    const actualKey = await scryptAsync(password, salt);

    if (actualKey.length !== expectedKey.length) {
      return false;
    }
    return crypto.timingSafeEqual(actualKey, expectedKey);
  } catch {
    return false;
  }
}
