import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  CharacterCustomization,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_SETTINGS,
  LevelProgressRecord,
  LoginLogRecord,
  PlayerProfile,
  PlayerSettings,
  ScoreLogRecord,
  SheetMetadata,
} from '../shared/types';

export interface StoredUser {
  id: string;
  username: string;
  usernameLower: string;
  passwordHash: string;
  passwordSalt: string;
  displayName: string;
  kelas: string;
  avatarId: string;
  customAvatarUrl: string | null;
  customization: CharacterCustomization;
  settings: PlayerSettings;
  totalScore: number;
  xp: number;
  unlockedLevel: number;
  completedLevels: Record<number, LevelProgressRecord>;
  loginCount: number;
  lastLoginAt: string;
  createdAt: string;
}

export interface GameDatabase {
  users: StoredUser[];
  loginLogs: LoginLogRecord[];
  scoreLogs: ScoreLogRecord[];
  sheetMeta: SheetMetadata | null;
}

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'game-db.json');

const EMPTY_DB: GameDatabase = {
  users: [],
  loginLogs: [],
  scoreLogs: [],
  sheetMeta: null,
};

let dbCache: GameDatabase | null = null;

function ensureDir() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
}

export function loadDb(): GameDatabase {
  if (dbCache) return dbCache;
  ensureDir();
  if (!fs.existsSync(DB_FILE)) {
    dbCache = structuredClone(EMPTY_DB);
    saveDb(dbCache);
    return dbCache;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<GameDatabase>;
    dbCache = {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      loginLogs: Array.isArray(parsed.loginLogs) ? parsed.loginLogs : [],
      scoreLogs: Array.isArray(parsed.scoreLogs) ? parsed.scoreLogs : [],
      sheetMeta: parsed.sheetMeta ?? null,
    };
  } catch {
    dbCache = structuredClone(EMPTY_DB);
  }
  return dbCache;
}

export function saveDb(db: GameDatabase): void {
  ensureDir();
  dbCache = db;
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function hashPassword(password: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  try {
    const candidate = crypto.scryptSync(password, storedSalt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    if (candidate.length !== expected.length) return false;
    return crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function toPublicProfile(user: StoredUser): PlayerProfile {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    kelas: user.kelas,
    avatarId: user.avatarId,
    customAvatarUrl: user.customAvatarUrl,
    customization: { ...DEFAULT_CUSTOMIZATION, ...(user.customization || {}) },
    settings: { ...DEFAULT_SETTINGS, ...(user.settings || {}) },
    totalScore: user.totalScore,
    xp: user.xp,
    unlockedLevel: user.unlockedLevel,
    completedLevels: user.completedLevels || {},
    loginCount: user.loginCount,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

export function isValidCustomAvatar(url: string | null | undefined): boolean {
  if (url === null || url === undefined || url === '') return true;
  if (typeof url !== 'string') return false;
  if (url.length > 480_000) return false; // max ~350KB base64 image
  if (
    url.startsWith('data:image/png;base64,') ||
    url.startsWith('data:image/jpeg;base64,') ||
    url.startsWith('data:image/webp;base64,')
  ) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)) {
    return value.toUpperCase();
  }
  return fallback;
}
