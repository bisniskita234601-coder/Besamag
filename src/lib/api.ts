import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  CharacterCustomization,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_SETTINGS,
  GameLevelMeta,
  LeaderboardEntry,
  LevelProgressRecord,
  LoginLogRecord,
  PlayerProfile,
  PlayerSettings,
  QuizQuestionPublic,
  ScoreLogRecord,
  SheetMetadata,
  UserRole,
  formatWib,
} from '../../shared/types';
import {
  GAME_LEVELS,
  QUIZ_BANK,
  getLevelById,
  getPublicQuestionsForLevel,
} from '../../shared/curriculum';
import {
  auth,
  db,
  handleFirestoreError,
  isTeacherAdmin,
  OperationType,
} from './firebase';
import {
  getGoogleAccessToken,
  signInWithGoogleAccount,
  signOutGoogleWorkspace,
} from './googleSheetsAuth';
import {
  appendLoginRowsClient,
  appendScoreRowsClient,
  findOrCreateSpreadsheetClient,
} from './sheetsClient';

export interface LevelWithQuestions extends GameLevelMeta {
  questions: QuizQuestionPublic[];
}

// Session state held purely in memory
let sessionToken: string | null = null;
let activeMode: 'cloud' | 'local' | null = null;
let activeLocalUserId: string | null = null;

export function setSessionToken(token: string | null) {
  sessionToken = token;
}

export function getSessionToken(): string | null {
  return sessionToken;
}

export function getAuthMode(): 'cloud' | 'local' | null {
  return activeMode;
}

// ---------- Local Storage Fallback DB (for Username+Password accounts without a server) ----------
const LOCAL_DB_KEY = 'besamag_local_db_v1';
const LOCAL_SHEET_META_KEY = 'besamag_sheet_meta_v1';

interface LocalUserRecord extends PlayerProfile {
  passwordSalt: string;
  passwordHash: string;
}

interface LocalDbShape {
  users: LocalUserRecord[];
  loginLogs: LoginLogRecord[];
  scoreLogs: ScoreLogRecord[];
}

function loadLocalDb(): LocalDbShape {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (!raw) return { users: [], loginLogs: [], scoreLogs: [] };
    const parsed = JSON.parse(raw) as Partial<LocalDbShape>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      loginLogs: Array.isArray(parsed.loginLogs) ? parsed.loginLogs : [],
      scoreLogs: Array.isArray(parsed.scoreLogs) ? parsed.scoreLogs : [],
    };
  } catch {
    return { users: [], loginLogs: [], scoreLogs: [] };
  }
}

function saveLocalDb(dbData: LocalDbShape) {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(dbData));
}

function loadLocalSheetMeta(): SheetMetadata | null {
  try {
    const raw = localStorage.getItem(LOCAL_SHEET_META_KEY);
    return raw ? (JSON.parse(raw) as SheetMetadata) : null;
  } catch {
    return null;
  }
}

function saveLocalSheetMeta(meta: SheetMetadata | null) {
  if (!meta) {
    localStorage.removeItem(LOCAL_SHEET_META_KEY);
  } else {
    localStorage.setItem(LOCAL_SHEET_META_KEY, JSON.stringify(meta));
  }
}

function saveCustomAvatarCache(uid: string, dataUrl: string | null) {
  const key = `besamag_avatar_${uid}`;
  if (!dataUrl) {
    localStorage.removeItem(key);
  } else if (dataUrl.startsWith('data:image/')) {
    try {
      localStorage.setItem(key, dataUrl);
    } catch {
      // Ignore storage quota overflow for oversized local image cache
    }
  }
}

function loadCustomAvatarCache(uid: string): string | null {
  return localStorage.getItem(`besamag_avatar_${uid}`);
}

function stripPassword(user: LocalUserRecord): PlayerProfile {
  const { passwordHash: _ph, passwordSalt: _ps, ...publicUser } = user;
  return publicUser;
}

function randomId(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${prefix}_${hex}`;
}

async function hashLocalPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function sanitizeAvatarId(val: unknown): 'cyber' | 'coder' | 'robot' {
  return val === 'coder' || val === 'robot' ? val : 'cyber';
}

function sanitizeHexColor(val: unknown, fallback: string): string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;
}

function sanitizeCustomization(input?: Partial<CharacterCustomization>): CharacterCustomization {
  const style =
    input?.style === 'coder' || input?.style === 'robot' ? input.style : 'explorer';
  const accessory =
    input?.accessory === 'none' ||
    input?.accessory === 'glasses' ||
    input?.accessory === 'headphones' ||
    input?.accessory === 'cap' ||
    input?.accessory === 'antenna'
      ? input.accessory
      : 'glasses';
  return {
    style,
    accessory,
    skinColor: sanitizeHexColor(input?.skinColor, DEFAULT_CUSTOMIZATION.skinColor),
    outfitColor: sanitizeHexColor(input?.outfitColor, DEFAULT_CUSTOMIZATION.outfitColor),
    hairColor: sanitizeHexColor(input?.hairColor, DEFAULT_CUSTOMIZATION.hairColor),
    accentColor: sanitizeHexColor(input?.accentColor, DEFAULT_CUSTOMIZATION.accentColor),
  };
}

function sanitizeSettings(input?: Partial<PlayerSettings>): PlayerSettings {
  const clamp = (n: unknown, min: number, max: number, fb: number) =>
    typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
  return {
    masterVolume: clamp(input?.masterVolume, 0, 100, DEFAULT_SETTINGS.masterVolume),
    sfxVolume: clamp(input?.sfxVolume, 0, 100, DEFAULT_SETTINGS.sfxVolume),
    bgmVolume: clamp(input?.bgmVolume, 0, 100, DEFAULT_SETTINGS.bgmVolume),
    gameSpeed: clamp(input?.gameSpeed, 0.6, 1.5, DEFAULT_SETTINGS.gameSpeed),
    muted: Boolean(input?.muted),
  };
}

function safeHttpsPhotoUrl(url: string | null | undefined): string {
  if (typeof url === 'string' && url.startsWith('https://') && url.length <= 300) {
    return url;
  }
  return '';
}

function computeTotalsFromCompleted(completedLevels: Record<number, LevelProgressRecord>) {
  const records = Object.values(completedLevels);
  return {
    totalScore: records.reduce((sum, r) => sum + (r.bestScore || 0), 0),
    totalStars: records.reduce((sum, r) => sum + (r.stars || 0), 0),
    completedCount: records.length,
  };
}

function makeUsernameFromEmailOrName(email: string | null, displayName: string): string {
  const raw = (email ? email.split('@')[0] : displayName)
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (raw.length >= 3) return raw.slice(0, 24);
  return `siswa_${randomId('u').slice(2, 7)}`;
}

async function fetchSheetConfig(): Promise<SheetMetadata | null> {
  if (isTeacherAdmin()) {
    const path = 'sheetConfig/main';
    try {
      const snap = await getDoc(doc(db, 'sheetConfig', 'main'));
      if (snap.exists()) {
        const d = snap.data();
        return {
          spreadsheetId: String(d.spreadsheetId),
          spreadsheetUrl: String(d.spreadsheetUrl),
          title: String(d.title),
          lastSyncedAt: d.lastSyncedAt ? String(d.lastSyncedAt) : null,
          connectedByEmail: d.connectedByEmail ? String(d.connectedByEmail) : null,
        };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }
  return loadLocalSheetMeta();
}

function ensureLocalUser(dbData: LocalDbShape): LocalUserRecord {
  const found = dbData.users.find((u) => u.id === activeLocalUserId);
  if (!found) {
    throw new Error('Sesi tidak ditemukan. Silakan masuk kembali.');
  }
  return found;
}

export const api = {
  // ---------- Google Cloud Auth (Firebase Auth + Firestore — 100% Free, Zero Card) ----------
  loginWithGoogle: async (preAuthenticatedUser?: User): Promise<{
    token: string;
    user: PlayerProfile;
    loginLog: LoginLogRecord;
    sheetMeta: SheetMetadata | null;
  } | null> => {
    let fbUser: User;
    if (preAuthenticatedUser) {
      fbUser = preAuthenticatedUser;
    } else {
      const signInRes = await signInWithGoogleAccount();
      if (signInRes.redirecting) {
        return null;
      }
      fbUser = signInRes.user;
    }
    const uid = fbUser.uid;
    const nowIso = new Date().toISOString();
    const nowWib = formatWib(nowIso);
    const defaultDisplayName = (fbUser.displayName || 'Siswa MTsN 1').trim().slice(0, 40);
    const defaultUsername = makeUsernameFromEmailOrName(fbUser.email, defaultDisplayName);
    const defaultPhoto = safeHttpsPhotoUrl(fbUser.photoURL);

    const playerPath = `players/${uid}`;
    const privatePath = `players/${uid}/private/state`;
    let profile: PlayerProfile;

    try {
      const playerRef = doc(db, 'players', uid);
      const privateRef = doc(db, 'players', uid, 'private', 'state');
      const [playerSnap, privateSnap] = await Promise.all([
        getDoc(playerRef),
        getDoc(privateRef),
      ]);

      if (!playerSnap.exists()) {
        const publicDoc = {
          uid,
          username: defaultUsername,
          displayName: defaultDisplayName.length >= 2 ? defaultDisplayName : 'Siswa MTsN 1',
          kelas: isTeacherAdmin() ? 'Guru MTsN 1 Pasuruan' : 'VII A',
          role: 'siswa' as UserRole,
          nomorInduk: '',
          profileCompleted: false,
          avatarId: 'cyber' as const,
          photoUrl: defaultPhoto,
          customization: { ...DEFAULT_CUSTOMIZATION },
          unlockedLevel: 1,
          totalScore: 0,
          totalStars: 0,
          completedCount: 0,
          xp: 0,
          loginCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(playerRef, publicDoc);

        const privateDoc = {
          uid,
          completedLevels: {},
          settings: { ...DEFAULT_SETTINGS },
          updatedAt: serverTimestamp(),
        };
        await setDoc(privateRef, privateDoc);

        profile = {
          id: uid,
          username: publicDoc.username,
          displayName: publicDoc.displayName,
          kelas: publicDoc.kelas,
          role: 'siswa',
          nomorInduk: '',
          profileCompleted: false,
          avatarId: publicDoc.avatarId,
          customAvatarUrl: loadCustomAvatarCache(uid) || defaultPhoto || null,
          customization: publicDoc.customization,
          settings: { ...DEFAULT_SETTINGS },
          totalScore: 0,
          xp: 0,
          unlockedLevel: 5,
          completedLevels: {},
          readModules: [],
          loginCount: 1,
          lastLoginAt: nowIso,
          createdAt: nowIso,
        };
      } else {
        const data = playerSnap.data();
        const nextLoginCount = (Number(data.loginCount) || 0) + 1;
        await updateDoc(playerRef, {
          loginCount: nextLoginCount,
          updatedAt: serverTimestamp(),
        });

        let completedLevels: Record<number, LevelProgressRecord> = {};
        let settings: PlayerSettings = { ...DEFAULT_SETTINGS };
        if (privateSnap.exists()) {
          const pData = privateSnap.data();
          completedLevels = (pData.completedLevels || {}) as Record<number, LevelProgressRecord>;
          settings = sanitizeSettings(pData.settings);
        } else {
          await setDoc(privateRef, {
            uid,
            completedLevels: {},
            settings: { ...DEFAULT_SETTINGS },
            updatedAt: serverTimestamp(),
          });
        }

        const cachedPhoto = loadCustomAvatarCache(uid);
        profile = {
          id: uid,
          username: String(data.username || defaultUsername),
          displayName: String(data.displayName || defaultDisplayName),
          kelas: String(data.kelas || 'VII A'),
          role: data.role === 'guru' ? 'guru' : 'siswa',
          nomorInduk: typeof data.nomorInduk === 'string' ? data.nomorInduk : '',
          profileCompleted: data.profileCompleted === true,
          avatarId: sanitizeAvatarId(data.avatarId),
          customAvatarUrl: cachedPhoto || (data.photoUrl ? String(data.photoUrl) : null),
          customization: sanitizeCustomization(data.customization),
          settings,
          totalScore: Number(data.totalScore) || 0,
          xp: Number(data.xp) || 0,
          unlockedLevel: 5,
          completedLevels,
          readModules: Array.isArray(data.readModules)
            ? data.readModules.filter((x: unknown): x is string => typeof x === 'string')
            : [],
          loginCount: nextLoginCount,
          lastLoginAt: nowIso,
          createdAt: nowIso,
        };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${playerPath} / ${privatePath}`);
    }

    const logId = randomId('log');
    const loginLog: LoginLogRecord = {
      id: logId,
      userId: uid,
      username: profile.username,
      displayName: profile.displayName,
      kelas: profile.kelas,
      loginTimeIso: nowIso,
      loginTimeWib: nowWib,
      userAgent: (navigator.userAgent || 'Browser').slice(0, 150),
      sheetSynced: false,
    };

    try {
      await setDoc(doc(db, 'loginLogs', logId), {
        uid,
        username: loginLog.username.slice(0, 32),
        displayName: loginLog.displayName.slice(0, 40),
        kelas: loginLog.kelas.slice(0, 30),
        loginTimeIso: loginLog.loginTimeIso,
        loginTimeWib: loginLog.loginTimeWib,
        userAgent: loginLog.userAgent,
        sheetSynced: false,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `loginLogs/${logId}`);
    }

    activeMode = 'cloud';
    activeLocalUserId = null;
    sessionToken = `cloud_${uid}`;
    const sheetMeta = await fetchSheetConfig().catch(() => null);
    return { token: sessionToken, user: profile, loginLog, sheetMeta };
  },

  // ---------- Local Username + Password Auth (Works offline on Vercel & GitHub Pages) ----------
  register: async (payload: {
    username: string;
    password: string;
    displayName: string;
    kelas: string;
  }) => {
    const cleanUsername = payload.username.trim().toLowerCase();
    if (!/^[a-z0-9_.-]{3,24}$/.test(cleanUsername)) {
      throw new Error('Username harus 3–24 karakter (huruf, angka, _, ., atau -).');
    }
    if (payload.password.length < 6) {
      throw new Error('Kata sandi minimal 6 karakter.');
    }
    const dbData = loadLocalDb();
    if (dbData.users.some((u) => u.username === cleanUsername)) {
      throw new Error('Username sudah terdaftar di perangkat ini. Silakan masuk.');
    }

    const nowIso = new Date().toISOString();
    const userId = randomId('usr');
    const salt = randomId('salt');
    const passwordHash = await hashLocalPassword(payload.password, salt);

    const newUser: LocalUserRecord = {
      id: userId,
      username: cleanUsername,
      displayName: (payload.displayName.trim() || cleanUsername).slice(0, 40),
      kelas: (payload.kelas.trim() || 'VII A').slice(0, 30),
      role: 'siswa',
      nomorInduk: '',
      profileCompleted: true,
      avatarId: 'cyber',
      customAvatarUrl: null,
      customization: { ...DEFAULT_CUSTOMIZATION },
      settings: { ...DEFAULT_SETTINGS },
      totalScore: 0,
      xp: 0,
      unlockedLevel: 1,
      completedLevels: {},
      loginCount: 1,
      lastLoginAt: nowIso,
      createdAt: nowIso,
      passwordSalt: salt,
      passwordHash,
    };

    const loginLog: LoginLogRecord = {
      id: randomId('log'),
      userId,
      username: newUser.username,
      displayName: newUser.displayName,
      kelas: newUser.kelas,
      loginTimeIso: nowIso,
      loginTimeWib: formatWib(nowIso),
      userAgent: (navigator.userAgent || 'Browser').slice(0, 150),
      sheetSynced: false,
    };

    dbData.users.push(newUser);
    dbData.loginLogs.unshift(loginLog);
    if (dbData.loginLogs.length > 300) dbData.loginLogs = dbData.loginLogs.slice(0, 300);
    saveLocalDb(dbData);

    activeMode = 'local';
    activeLocalUserId = userId;
    sessionToken = `local_${userId}`;
    return {
      token: sessionToken,
      user: stripPassword(newUser),
      loginLog,
      sheetMeta: loadLocalSheetMeta(),
    };
  },

  login: async (payload: { username: string; password: string }) => {
    const cleanUsername = payload.username.trim().toLowerCase();
    const dbData = loadLocalDb();
    const user = dbData.users.find((u) => u.username === cleanUsername);
    if (!user) {
      throw new Error('Akun belum ditemukan di HP ini. Silakan Daftar Baru atau Masuk dengan Google.');
    }
    const candidateHash = await hashLocalPassword(payload.password, user.passwordSalt);
    if (candidateHash !== user.passwordHash) {
      throw new Error('Kata sandi salah. Silakan coba lagi.');
    }

    const nowIso = new Date().toISOString();
    user.loginCount += 1;
    user.lastLoginAt = nowIso;

    const loginLog: LoginLogRecord = {
      id: randomId('log'),
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      kelas: user.kelas,
      loginTimeIso: nowIso,
      loginTimeWib: formatWib(nowIso),
      userAgent: (navigator.userAgent || 'Browser').slice(0, 150),
      sheetSynced: false,
    };

    dbData.loginLogs.unshift(loginLog);
    if (dbData.loginLogs.length > 300) dbData.loginLogs = dbData.loginLogs.slice(0, 300);
    saveLocalDb(dbData);

    activeMode = 'local';
    activeLocalUserId = user.id;
    sessionToken = `local_${user.id}`;
    return {
      token: sessionToken,
      user: stripPassword(user),
      loginLog,
      sheetMeta: loadLocalSheetMeta(),
    };
  },

  // ---------- Teacher Login Using Nomor Induk (NIP — No Google Required) ----------
  loginTeacherWithNip: async (payload: {
    fullName: string;
    nip: string;
    password: string;
  }) => {
    const cleanName = payload.fullName.trim().slice(0, 40);
    const cleanNip = payload.nip.replace(/\D/g, '');
    if (!/^\d{8,20}$/.test(cleanNip)) {
      throw new Error('Nomor Induk / NIP harus berisi 8–20 digit angka.');
    }
    if (payload.password.length < 6) {
      throw new Error('Kata sandi minimal 6 karakter.');
    }

    const dbData = loadLocalDb();
    const nipUsername = `nip_${cleanNip}`;
    let user = dbData.users.find(
      (u) => u.username === nipUsername || (u.role === 'guru' && u.nomorInduk === cleanNip)
    );
    const nowIso = new Date().toISOString();

    if (user) {
      const candidateHash = await hashLocalPassword(payload.password, user.passwordSalt);
      if (candidateHash !== user.passwordHash) {
        throw new Error('Kata sandi guru salah. Gunakan menu Reset Sandi jika lupa.');
      }
      user.loginCount += 1;
      user.lastLoginAt = nowIso;
      user.role = 'guru';
      user.nomorInduk = cleanNip;
      user.kelas = 'Guru MTsN 1 Pasuruan';
      user.profileCompleted = true;
      if (cleanName.length >= 3) {
        user.displayName = cleanName;
      }
    } else {
      if (cleanName.length < 3) {
        throw new Error('Masukkan Nama Lengkap Guru (minimal 3 karakter).');
      }
      const userId = randomId('guru');
      const salt = randomId('salt');
      const passwordHash = await hashLocalPassword(payload.password, salt);
      user = {
        id: userId,
        username: nipUsername,
        displayName: cleanName,
        kelas: 'Guru MTsN 1 Pasuruan',
        role: 'guru',
        nomorInduk: cleanNip,
        profileCompleted: true,
        avatarId: 'coder',
        customAvatarUrl: null,
        customization: { ...DEFAULT_CUSTOMIZATION },
        settings: { ...DEFAULT_SETTINGS },
        totalScore: 0,
        xp: 0,
        unlockedLevel: 5,
        completedLevels: {},
        loginCount: 1,
        lastLoginAt: nowIso,
        createdAt: nowIso,
        passwordSalt: salt,
        passwordHash,
      };
      dbData.users.push(user);
    }

    const loginLog: LoginLogRecord = {
      id: randomId('log'),
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      kelas: user.kelas,
      loginTimeIso: nowIso,
      loginTimeWib: formatWib(nowIso),
      userAgent: (navigator.userAgent || 'Browser').slice(0, 150),
      sheetSynced: false,
    };

    dbData.loginLogs.unshift(loginLog);
    if (dbData.loginLogs.length > 300) dbData.loginLogs = dbData.loginLogs.slice(0, 300);
    saveLocalDb(dbData);

    activeMode = 'local';
    activeLocalUserId = user.id;
    sessionToken = `local_${user.id}`;
    return {
      token: sessionToken,
      user: stripPassword(user),
      loginLog,
      sheetMeta: loadLocalSheetMeta(),
    };
  },

  // ---------- Mandatory Post-Google Onboarding (Nama Lengkap + Siswa / Guru) ----------
  completeGoogleOnboarding: async (payload: {
    role: UserRole;
    displayName: string;
    kelas: string;
    nomorInduk: string;
  }): Promise<{ user: PlayerProfile }> => {
    if (activeMode !== 'cloud' || !auth.currentUser) {
      throw new Error('Hanya berlaku untuk akun Google yang sedang aktif.');
    }
    const cleanName = payload.displayName.trim().slice(0, 40);
    if (cleanName.length < 3) {
      throw new Error('Nama lengkap minimal 3 karakter.');
    }
    const cleanRole: UserRole = payload.role === 'guru' ? 'guru' : 'siswa';
    const cleanNip = cleanRole === 'guru' ? payload.nomorInduk.replace(/\D/g, '') : '';
    if (cleanRole === 'guru' && !/^\d{8,20}$/.test(cleanNip)) {
      throw new Error('Nomor Induk / NIP guru harus berisi 8–20 digit angka.');
    }
    const cleanKelas =
      cleanRole === 'guru'
        ? 'Guru MTsN 1 Pasuruan'
        : (payload.kelas.trim() || 'VII A').slice(0, 30);

    const uid = auth.currentUser.uid;
    const path = `players/${uid}`;
    try {
      const playerRef = doc(db, 'players', uid);
      const [playerSnap, privateSnap] = await Promise.all([
        getDoc(playerRef),
        getDoc(doc(db, 'players', uid, 'private', 'state')),
      ]);
      await updateDoc(playerRef, {
        displayName: cleanName,
        kelas: cleanKelas,
        role: cleanRole,
        nomorInduk: cleanNip,
        profileCompleted: true,
        updatedAt: serverTimestamp(),
      });

      const prev = playerSnap.data() || {};
      const pData = privateSnap.exists() ? privateSnap.data() : {};
      return {
        user: {
          id: uid,
          username: String(prev.username || 'siswa'),
          displayName: cleanName,
          kelas: cleanKelas,
          role: cleanRole,
          nomorInduk: cleanNip,
          profileCompleted: true,
          avatarId: sanitizeAvatarId(prev.avatarId),
          customAvatarUrl: loadCustomAvatarCache(uid) || (prev.photoUrl ? String(prev.photoUrl) : null),
          customization: sanitizeCustomization(prev.customization),
          settings: sanitizeSettings(pData.settings),
          totalScore: Number(prev.totalScore) || 0,
          xp: Number(prev.xp) || 0,
          unlockedLevel: 5,
          completedLevels: (pData.completedLevels || {}) as Record<number, LevelProgressRecord>,
          readModules: Array.isArray(prev.readModules)
            ? prev.readModules.filter((x: unknown): x is string => typeof x === 'string')
            : [],
          loginCount: Number(prev.loginCount) || 1,
          lastLoginAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        },
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // ---------- Local Account Password Change & Reset ----------
  changeLocalPassword: async (oldPassword: string, newPassword: string): Promise<void> => {
    if (activeMode !== 'local' || !activeLocalUserId) {
      throw new Error('Ganti sandi di aplikasi hanya untuk akun lokal / Guru NIP.');
    }
    if (newPassword.length < 6) {
      throw new Error('Kata sandi baru minimal 6 karakter.');
    }
    const dbData = loadLocalDb();
    const user = ensureLocalUser(dbData);
    const candidateHash = await hashLocalPassword(oldPassword, user.passwordSalt);
    if (candidateHash !== user.passwordHash) {
      throw new Error('Kata sandi lama tidak sesuai.');
    }
    const newSalt = randomId('salt');
    const newHash = await hashLocalPassword(newPassword, newSalt);
    user.passwordSalt = newSalt;
    user.passwordHash = newHash;
    saveLocalDb(dbData);
  },

  resetLocalPassword: async (
    identifier: string,
    newPassword: string
  ): Promise<{ username: string; displayName: string; role: UserRole }> => {
    const raw = identifier.trim().toLowerCase();
    const digitsOnly = identifier.replace(/\D/g, '');
    if (!raw) {
      throw new Error('Masukkan Username siswa atau Nomor Induk (NIP) guru.');
    }
    if (newPassword.length < 6) {
      throw new Error('Kata sandi baru minimal 6 karakter.');
    }
    const dbData = loadLocalDb();
    const user = dbData.users.find(
      (u) =>
        u.username === raw ||
        (digitsOnly.length >= 8 && (u.username === `nip_${digitsOnly}` || u.nomorInduk === digitsOnly))
    );
    if (!user) {
      throw new Error('Akun dengan username / Nomor Induk tersebut belum terdaftar di perangkat ini.');
    }
    const newSalt = randomId('salt');
    const newHash = await hashLocalPassword(newPassword, newSalt);
    user.passwordSalt = newSalt;
    user.passwordHash = newHash;
    saveLocalDb(dbData);
    return {
      username: user.username,
      displayName: user.displayName,
      role: user.role === 'guru' ? 'guru' : 'siswa',
    };
  },

  logout: async () => {
    if (activeMode === 'cloud') {
      await signOutGoogleWorkspace().catch(() => {});
    }
    activeMode = null;
    activeLocalUserId = null;
    sessionToken = null;
    return { ok: true };
  },

  // ---------- Profile & Settings ----------
  updateProfile: async (payload: {
    displayName?: string;
    kelas?: string;
    avatarId?: string;
    customAvatarUrl?: string | null;
    customization?: CharacterCustomization;
  }): Promise<{ user: PlayerProfile }> => {
    const cleanName = (payload.displayName || '').trim().slice(0, 40);
    const cleanKelas = (payload.kelas || '').trim().slice(0, 30);
    const cleanAvatarId = sanitizeAvatarId(payload.avatarId);
    const cleanCustom = sanitizeCustomization(payload.customization);

    if (activeMode === 'cloud' && auth.currentUser) {
      const uid = auth.currentUser.uid;
      if (payload.customAvatarUrl === null) {
        saveCustomAvatarCache(uid, null);
      } else if (payload.customAvatarUrl?.startsWith('data:image/')) {
        saveCustomAvatarCache(uid, payload.customAvatarUrl);
      }

      const safePhoto =
        payload.customAvatarUrl === null
          ? ''
          : safeHttpsPhotoUrl(payload.customAvatarUrl || auth.currentUser.photoURL);

      const path = `players/${uid}`;
      try {
        const playerRef = doc(db, 'players', uid);
        const [playerSnap, privateSnap] = await Promise.all([
          getDoc(playerRef),
          getDoc(doc(db, 'players', uid, 'private', 'state')),
        ]);
        const prev = playerSnap.data() || {};
        const nextName = cleanName.length >= 2 ? cleanName : String(prev.displayName || 'Siswa');
        const nextKelas = cleanKelas.length >= 2 ? cleanKelas : String(prev.kelas || 'VII A');

        await updateDoc(playerRef, {
          displayName: nextName,
          kelas: nextKelas,
          avatarId: cleanAvatarId,
          photoUrl: safePhoto,
          customization: cleanCustom,
          updatedAt: serverTimestamp(),
        });

        const pData = privateSnap.exists() ? privateSnap.data() : {};
        return {
          user: {
            id: uid,
            username: String(prev.username || 'siswa'),
            displayName: nextName,
            kelas: nextKelas,
            role: prev.role === 'guru' ? 'guru' : 'siswa',
            nomorInduk: typeof prev.nomorInduk === 'string' ? prev.nomorInduk : '',
            profileCompleted: prev.profileCompleted === true,
            avatarId: cleanAvatarId,
            customAvatarUrl: loadCustomAvatarCache(uid) || safePhoto || null,
            customization: cleanCustom,
            settings: sanitizeSettings(pData.settings),
            totalScore: Number(prev.totalScore) || 0,
            xp: Number(prev.xp) || 0,
            unlockedLevel: 5,
            completedLevels: (pData.completedLevels || {}) as Record<number, LevelProgressRecord>,
            readModules: Array.isArray(prev.readModules)
              ? prev.readModules.filter((x: unknown): x is string => typeof x === 'string')
              : [],
            loginCount: Number(prev.loginCount) || 1,
            lastLoginAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          },
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }

    const dbData = loadLocalDb();
    const user = ensureLocalUser(dbData);
    if (cleanName.length >= 2) user.displayName = cleanName;
    if (cleanKelas.length >= 2) user.kelas = cleanKelas;
    user.avatarId = cleanAvatarId;
    user.customAvatarUrl =
      payload.customAvatarUrl === undefined ? user.customAvatarUrl : payload.customAvatarUrl;
    user.customization = cleanCustom;
    saveLocalDb(dbData);
    return { user: stripPassword(user) };
  },

  updateSettings: async (settings: PlayerSettings): Promise<{ user: PlayerProfile }> => {
    const cleanSettings = sanitizeSettings(settings);
    if (activeMode === 'cloud' && auth.currentUser) {
      const uid = auth.currentUser.uid;
      const path = `players/${uid}/private/state`;
      try {
        const privateRef = doc(db, 'players', uid, 'private', 'state');
        const [playerSnap, privateSnap] = await Promise.all([
          getDoc(doc(db, 'players', uid)),
          getDoc(privateRef),
        ]);
        const pData = privateSnap.exists() ? privateSnap.data() : {};
        await updateDoc(privateRef, {
          completedLevels: pData.completedLevels || {},
          settings: cleanSettings,
          updatedAt: serverTimestamp(),
        });
        const pub = playerSnap.data() || {};
        return {
          user: {
            id: uid,
            username: String(pub.username || 'siswa'),
            displayName: String(pub.displayName || 'Siswa'),
            kelas: String(pub.kelas || 'VII A'),
            role: pub.role === 'guru' ? 'guru' : 'siswa',
            nomorInduk: typeof pub.nomorInduk === 'string' ? pub.nomorInduk : '',
            profileCompleted: pub.profileCompleted === true,
            avatarId: sanitizeAvatarId(pub.avatarId),
            customAvatarUrl: loadCustomAvatarCache(uid) || (pub.photoUrl ? String(pub.photoUrl) : null),
            customization: sanitizeCustomization(pub.customization),
            settings: cleanSettings,
            totalScore: Number(pub.totalScore) || 0,
            xp: Number(pub.xp) || 0,
            unlockedLevel: 5,
            completedLevels: (pData.completedLevels || {}) as Record<number, LevelProgressRecord>,
            readModules: Array.isArray(pub.readModules)
              ? pub.readModules.filter((x: unknown): x is string => typeof x === 'string')
              : [],
            loginCount: Number(pub.loginCount) || 1,
            lastLoginAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          },
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }

    const dbData = loadLocalDb();
    const user = ensureLocalUser(dbData);
    user.settings = cleanSettings;
    saveLocalDb(dbData);
    return { user: stripPassword(user) };
  },

  // ---------- Levels & Quiz (100% Client Curriculum) ----------
  getLevels: async (): Promise<{ levels: LevelWithQuestions[] }> => {
    return {
      levels: GAME_LEVELS.map((lvl) => ({
        ...lvl,
        questions: getPublicQuestionsForLevel(lvl.id),
      })),
    };
  },

  checkQuizAnswer: async (questionId: string, selectedIndex: number) => {
    const q = QUIZ_BANK.find((item) => item.id === questionId);
    if (!q) {
      throw new Error('Soal tidak ditemukan.');
    }
    return {
      questionId: q.id,
      correct: selectedIndex === q.correctIndex,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    };
  },

  submitLevelProgress: async (payload: {
    levelId: number;
    answers: Record<string, number>;
    shardsCollected: number;
  }) => {
    const numericLevelId = Number(payload.levelId);
    const levelMeta = getLevelById(numericLevelId);
    if (!levelMeta) throw new Error('Level tidak ditemukan.');

    const levelQuestions = QUIZ_BANK.filter((q) => q.levelId === numericLevelId);
    const totalQuestions = levelQuestions.length;
    let correctCount = 0;
    for (const q of levelQuestions) {
      if (payload.answers[q.id] === q.correctIndex) correctCount += 1;
    }

    const cleanShards = Math.min(10, Math.max(0, Math.floor(Number(payload.shardsCollected) || 0)));
    const accuracyPercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const passed = accuracyPercent >= levelMeta.passingScorePercent;
    const stars = !passed ? 0 : accuracyPercent === 100 ? 3 : accuracyPercent >= 75 ? 2 : 1;
    const levelScore = correctCount * 100 + cleanShards * 20 + (passed ? 100 : 0);
    const nowIso = new Date().toISOString();

    if (activeMode === 'cloud' && auth.currentUser) {
      const uid = auth.currentUser.uid;
      try {
        const playerRef = doc(db, 'players', uid);
        const privateRef = doc(db, 'players', uid, 'private', 'state');
        const [playerSnap, privateSnap] = await Promise.all([
          getDoc(playerRef),
          getDoc(privateRef),
        ]);
        const pub = playerSnap.data() || {};
        const pData = privateSnap.exists() ? privateSnap.data() : {};
        const completedLevels: Record<number, LevelProgressRecord> = {
          ...((pData.completedLevels || {}) as Record<number, LevelProgressRecord>),
        };
        const prev = completedLevels[numericLevelId];
        if (
          passed &&
          (!prev || levelScore > prev.bestScore || stars > prev.stars || cleanShards > prev.shardsCollected)
        ) {
          completedLevels[numericLevelId] = {
            levelId: numericLevelId,
            bestScore: Math.max(prev?.bestScore || 0, levelScore),
            correctCount: Math.max(prev?.correctCount || 0, correctCount),
            totalQuestions,
            stars: Math.max(prev?.stars || 0, stars),
            shardsCollected: Math.max(prev?.shardsCollected || 0, cleanShards),
            completedAt: nowIso,
          };
        }

        const nextUnlocked =
          passed && numericLevelId < GAME_LEVELS.length
            ? Math.max(Number(pub.unlockedLevel) || 1, numericLevelId + 1)
            : Math.min(5, Math.max(1, Number(pub.unlockedLevel) || 1));

        const totals = computeTotalsFromCompleted(completedLevels);
        const nextXp = (Number(pub.xp) || 0) + Math.round(levelScore * 0.6);

        await updateDoc(privateRef, {
          completedLevels,
          settings: sanitizeSettings(pData.settings),
          updatedAt: serverTimestamp(),
        });

        await updateDoc(playerRef, {
          unlockedLevel: nextUnlocked,
          totalScore: totals.totalScore,
          totalStars: totals.totalStars,
          completedCount: totals.completedCount,
          xp: nextXp,
          updatedAt: serverTimestamp(),
        });

        const scoreLogId = randomId('scr');
        const scoreLog: ScoreLogRecord = {
          id: scoreLogId,
          userId: uid,
          username: String(pub.username || 'siswa'),
          displayName: String(pub.displayName || 'Siswa'),
          kelas: String(pub.kelas || 'VII A'),
          levelId: numericLevelId,
          levelTitle: levelMeta.title,
          topic: levelMeta.subtitle,
          correctCount,
          totalQuestions,
          shardsCollected: cleanShards,
          levelScore,
          totalScore: totals.totalScore,
          status: passed ? 'LULUS' : 'MENGULANG',
          recordedAtIso: nowIso,
          recordedAtWib: formatWib(nowIso),
          sheetSynced: false,
        };

        await setDoc(doc(db, 'scoreLogs', scoreLogId), {
          uid,
          username: scoreLog.username.slice(0, 32),
          displayName: scoreLog.displayName.slice(0, 40),
          kelas: scoreLog.kelas.slice(0, 30),
          levelId: numericLevelId,
          levelTitle: scoreLog.levelTitle.slice(0, 80),
          topic: scoreLog.topic.slice(0, 100),
          correctCount,
          totalQuestions,
          shardsCollected: cleanShards,
          levelScore,
          totalScore: totals.totalScore,
          status: scoreLog.status,
          recordedAtIso: nowIso,
          recordedAtWib: scoreLog.recordedAtWib,
          sheetSynced: false,
          createdAt: serverTimestamp(),
        });

        const updatedUser: PlayerProfile = {
          id: uid,
          username: scoreLog.username,
          displayName: scoreLog.displayName,
          kelas: scoreLog.kelas,
          role: pub.role === 'guru' ? 'guru' : 'siswa',
          nomorInduk: typeof pub.nomorInduk === 'string' ? pub.nomorInduk : '',
          profileCompleted: pub.profileCompleted === true,
          avatarId: sanitizeAvatarId(pub.avatarId),
          customAvatarUrl: loadCustomAvatarCache(uid) || (pub.photoUrl ? String(pub.photoUrl) : null),
          customization: sanitizeCustomization(pub.customization),
          settings: sanitizeSettings(pData.settings),
          totalScore: totals.totalScore,
          xp: nextXp,
          unlockedLevel: 5,
          completedLevels,
          readModules: Array.isArray(pub.readModules)
            ? pub.readModules.filter((x: unknown): x is string => typeof x === 'string')
            : [],
          loginCount: Number(pub.loginCount) || 1,
          lastLoginAt: nowIso,
          createdAt: nowIso,
        };

        return {
          passed,
          correctCount,
          totalQuestions,
          accuracyPercent,
          stars,
          levelScore,
          shardsCollected: cleanShards,
          scoreLog,
          user: updatedUser,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `players/${uid}`);
      }
    }

    // Local mode
    const dbData = loadLocalDb();
    const user = ensureLocalUser(dbData);
    const prev = user.completedLevels[numericLevelId];
    if (
      passed &&
      (!prev || levelScore > prev.bestScore || stars > prev.stars || cleanShards > prev.shardsCollected)
    ) {
      user.completedLevels[numericLevelId] = {
        levelId: numericLevelId,
        bestScore: Math.max(prev?.bestScore || 0, levelScore),
        correctCount: Math.max(prev?.correctCount || 0, correctCount),
        totalQuestions,
        stars: Math.max(prev?.stars || 0, stars),
        shardsCollected: Math.max(prev?.shardsCollected || 0, cleanShards),
        completedAt: nowIso,
      };
    }
    if (passed && numericLevelId < GAME_LEVELS.length) {
      user.unlockedLevel = Math.max(user.unlockedLevel || 1, numericLevelId + 1);
    }
    const totals = computeTotalsFromCompleted(user.completedLevels);
    user.totalScore = totals.totalScore;
    user.xp = (user.xp || 0) + Math.round(levelScore * 0.6);

    const scoreLog: ScoreLogRecord = {
      id: randomId('scr'),
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      kelas: user.kelas,
      levelId: numericLevelId,
      levelTitle: levelMeta.title,
      topic: levelMeta.subtitle,
      correctCount,
      totalQuestions,
      shardsCollected: cleanShards,
      levelScore,
      totalScore: user.totalScore,
      status: passed ? 'LULUS' : 'MENGULANG',
      recordedAtIso: nowIso,
      recordedAtWib: formatWib(nowIso),
      sheetSynced: false,
    };

    dbData.scoreLogs.unshift(scoreLog);
    if (dbData.scoreLogs.length > 500) dbData.scoreLogs = dbData.scoreLogs.slice(0, 500);
    saveLocalDb(dbData);

    return {
      passed,
      correctCount,
      totalQuestions,
      accuracyPercent,
      stars,
      levelScore,
      shardsCollected: cleanShards,
      scoreLog,
      user: stripPassword(user),
    };
  },

  // ---------- Leaderboard & Logs ----------
  getLeaderboard: async (): Promise<{
    entries: LeaderboardEntry[];
    onlineCount: number;
    updatedAt: string;
  }> => {
    if (activeMode === 'cloud' && auth.currentUser?.emailVerified) {
      const path = 'players';
      try {
        const q = query(
          collection(db, path),
          where('totalScore', '>=', 0),
          orderBy('totalScore', 'desc'),
          limit(50)
        );
        const snap = await getDocs(q);
        const entries: LeaderboardEntry[] = snap.docs.map((d, idx) => {
          const data = d.data();
          const cust = sanitizeCustomization(data.customization);
          return {
            rank: idx + 1,
            id: d.id,
            username: String(data.username || 'siswa'),
            displayName: String(data.displayName || 'Siswa'),
            kelas: String(data.kelas || 'VII A'),
            avatarId: sanitizeAvatarId(data.avatarId),
            customAvatarUrl: data.photoUrl ? String(data.photoUrl) : null,
            totalScore: Number(data.totalScore) || 0,
            xp: Number(data.xp) || 0,
            completedCount: Number(data.completedCount) || 0,
            totalStars: Number(data.totalStars) || 0,
            characterStyle: cust.style,
            outfitColor: cust.outfitColor,
            lastLoginAt: new Date().toISOString(),
          };
        });
        return {
          entries,
          onlineCount: entries.length,
          updatedAt: new Date().toISOString(),
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }

    const dbData = loadLocalDb();
    const sorted = [...dbData.users].sort((a, b) => b.totalScore - a.totalScore);
    const entries: LeaderboardEntry[] = sorted.map((u, idx) => {
      const totals = computeTotalsFromCompleted(u.completedLevels);
      return {
        rank: idx + 1,
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        kelas: u.kelas,
        avatarId: u.avatarId,
        customAvatarUrl: u.customAvatarUrl,
        totalScore: u.totalScore,
        xp: u.xp,
        completedCount: totals.completedCount,
        totalStars: totals.totalStars,
        characterStyle: u.customization.style,
        outfitColor: u.customization.outfitColor,
        lastLoginAt: u.lastLoginAt,
      };
    });
    return {
      entries,
      onlineCount: entries.length,
      updatedAt: new Date().toISOString(),
    };
  },

  getLogs: async (): Promise<{
    loginLogs: LoginLogRecord[];
    scoreLogs: ScoreLogRecord[];
    unsyncedLogins: number;
    unsyncedScores: number;
    sheetMeta: SheetMetadata | null;
  }> => {
    if (activeMode === 'cloud' && auth.currentUser?.emailVerified) {
      const uid = auth.currentUser.uid;
      const admin = isTeacherAdmin();
      try {
        const loginQ = admin
          ? query(collection(db, 'loginLogs'), limit(100))
          : query(collection(db, 'loginLogs'), where('uid', '==', uid), limit(50));
        const scoreQ = admin
          ? query(collection(db, 'scoreLogs'), limit(100))
          : query(collection(db, 'scoreLogs'), where('uid', '==', uid), limit(50));
        const [loginSnap, scoreSnap, sheetMeta] = await Promise.all([
          getDocs(loginQ),
          getDocs(scoreQ),
          fetchSheetConfig(),
        ]);

        const loginLogs: LoginLogRecord[] = loginSnap.docs
          .map((d) => {
            const r = d.data();
            return {
              id: d.id,
              userId: String(r.uid),
              username: String(r.username),
              displayName: String(r.displayName),
              kelas: String(r.kelas),
              loginTimeIso: String(r.loginTimeIso),
              loginTimeWib: String(r.loginTimeWib),
              userAgent: String(r.userAgent || ''),
              sheetSynced: Boolean(r.sheetSynced),
            };
          })
          .sort((a, b) => b.loginTimeIso.localeCompare(a.loginTimeIso));

        const scoreLogs: ScoreLogRecord[] = scoreSnap.docs
          .map((d) => {
            const r = d.data();
            return {
              id: d.id,
              userId: String(r.uid),
              username: String(r.username),
              displayName: String(r.displayName),
              kelas: String(r.kelas),
              levelId: Number(r.levelId),
              levelTitle: String(r.levelTitle),
              topic: String(r.topic),
              correctCount: Number(r.correctCount),
              totalQuestions: Number(r.totalQuestions),
              shardsCollected: Number(r.shardsCollected),
              levelScore: Number(r.levelScore),
              totalScore: Number(r.totalScore),
              status: r.status === 'LULUS' ? ('LULUS' as const) : ('MENGULANG' as const),
              recordedAtIso: String(r.recordedAtIso),
              recordedAtWib: String(r.recordedAtWib),
              sheetSynced: Boolean(r.sheetSynced),
            };
          })
          .sort((a, b) => b.recordedAtIso.localeCompare(a.recordedAtIso));

        return {
          loginLogs,
          scoreLogs,
          unsyncedLogins: loginLogs.filter((l) => !l.sheetSynced).length,
          unsyncedScores: scoreLogs.filter((s) => !s.sheetSynced).length,
          sheetMeta,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'loginLogs / scoreLogs');
      }
    }

    const dbData = loadLocalDb();
    return {
      loginLogs: dbData.loginLogs.slice(0, 100),
      scoreLogs: dbData.scoreLogs.slice(0, 100),
      unsyncedLogins: dbData.loginLogs.filter((l) => !l.sheetSynced).length,
      unsyncedScores: dbData.scoreLogs.filter((s) => !s.sheetSynced).length,
      sheetMeta: loadLocalSheetMeta(),
    };
  },

  // ---------- Direct Browser Google Sheets Sync ----------
  getSheetMeta: async (): Promise<{ sheetMeta: SheetMetadata | null }> => {
    const sheetMeta = await fetchSheetConfig().catch(() => loadLocalSheetMeta());
    return { sheetMeta };
  },

  initSheet: async (payload: {
    existingSpreadsheetId?: string;
    connectedByEmail?: string | null;
  }): Promise<{ sheetMeta: SheetMetadata }> => {
    const token = getGoogleAccessToken();
    if (!token) throw new Error('Token Google belum aktif. Silakan masuk Google terlebih dahulu.');
    const meta = await findOrCreateSpreadsheetClient(
      token,
      payload.existingSpreadsheetId,
      payload.connectedByEmail
    );
    saveLocalSheetMeta(meta);
    if (isTeacherAdmin()) {
      try {
        await setDoc(doc(db, 'sheetConfig', 'main'), {
          spreadsheetId: meta.spreadsheetId,
          spreadsheetUrl: meta.spreadsheetUrl,
          title: meta.title.slice(0, 120),
          lastSyncedAt: meta.lastSyncedAt || '',
          connectedByEmail: meta.connectedByEmail || '',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'sheetConfig/main');
      }
    }
    return { sheetMeta: meta };
  },

  appendLoginToSheet: async (logId: string): Promise<{ ok: boolean; sheetMeta: SheetMetadata }> => {
    const token = getGoogleAccessToken();
    const meta = await fetchSheetConfig();
    if (!token || !meta?.spreadsheetId) {
      throw new Error('Google Sheets belum terhubung.');
    }
    const logsData = await api.getLogs();
    const row = logsData.loginLogs.find((l) => l.id === logId);
    if (!row || row.sheetSynced) {
      return { ok: true, sheetMeta: meta };
    }
    await appendLoginRowsClient(meta.spreadsheetId, token, [row]);
    if (activeMode === 'cloud' && auth.currentUser?.emailVerified) {
      await updateDoc(doc(db, 'loginLogs', logId), { sheetSynced: true }).catch(() => {});
    } else {
      const dbData = loadLocalDb();
      const target = dbData.loginLogs.find((l) => l.id === logId);
      if (target) target.sheetSynced = true;
      saveLocalDb(dbData);
    }
    const updatedMeta = { ...meta, lastSyncedAt: new Date().toISOString() };
    saveLocalSheetMeta(updatedMeta);
    return { ok: true, sheetMeta: updatedMeta };
  },

  appendScoreToSheet: async (logId: string): Promise<{ ok: boolean; sheetMeta: SheetMetadata }> => {
    const token = getGoogleAccessToken();
    const meta = await fetchSheetConfig();
    if (!token || !meta?.spreadsheetId) {
      throw new Error('Google Sheets belum terhubung.');
    }
    const logsData = await api.getLogs();
    const row = logsData.scoreLogs.find((s) => s.id === logId);
    if (!row || row.sheetSynced) {
      return { ok: true, sheetMeta: meta };
    }
    await appendScoreRowsClient(meta.spreadsheetId, token, [row]);
    if (activeMode === 'cloud' && auth.currentUser?.emailVerified) {
      await updateDoc(doc(db, 'scoreLogs', logId), { sheetSynced: true }).catch(() => {});
    } else {
      const dbData = loadLocalDb();
      const target = dbData.scoreLogs.find((s) => s.id === logId);
      if (target) target.sheetSynced = true;
      saveLocalDb(dbData);
    }
    const updatedMeta = { ...meta, lastSyncedAt: new Date().toISOString() };
    saveLocalSheetMeta(updatedMeta);
    return { ok: true, sheetMeta: updatedMeta };
  },

  syncAllToSheet: async (): Promise<{
    ok: boolean;
    syncedLogins: number;
    syncedScores: number;
    sheetMeta: SheetMetadata;
  }> => {
    const token = getGoogleAccessToken();
    const meta = await fetchSheetConfig();
    if (!token || !meta?.spreadsheetId) {
      throw new Error('Google Sheets belum terhubung.');
    }

    const logsData = await api.getLogs();
    const pendingLogins = logsData.loginLogs.filter((l) => !l.sheetSynced);
    const pendingScores = logsData.scoreLogs.filter((s) => !s.sheetSynced);

    if (pendingLogins.length > 0) {
      await appendLoginRowsClient(meta.spreadsheetId, token, pendingLogins);
    }
    if (pendingScores.length > 0) {
      await appendScoreRowsClient(meta.spreadsheetId, token, pendingScores);
    }

    if (activeMode === 'cloud' && auth.currentUser?.emailVerified) {
      await Promise.all([
        ...pendingLogins.map((l) =>
          updateDoc(doc(db, 'loginLogs', l.id), { sheetSynced: true }).catch(() => {})
        ),
        ...pendingScores.map((s) =>
          updateDoc(doc(db, 'scoreLogs', s.id), { sheetSynced: true }).catch(() => {})
        ),
      ]);
    } else {
      const dbData = loadLocalDb();
      const loginIds = new Set(pendingLogins.map((l) => l.id));
      const scoreIds = new Set(pendingScores.map((s) => s.id));
      for (const l of dbData.loginLogs) {
        if (loginIds.has(l.id)) l.sheetSynced = true;
      }
      for (const s of dbData.scoreLogs) {
        if (scoreIds.has(s.id)) s.sheetSynced = true;
      }
      saveLocalDb(dbData);
    }

    const updatedMeta: SheetMetadata = {
      ...meta,
      lastSyncedAt: new Date().toISOString(),
    };
    saveLocalSheetMeta(updatedMeta);
    if (isTeacherAdmin()) {
      await updateDoc(doc(db, 'sheetConfig', 'main'), {
        lastSyncedAt: updatedMeta.lastSyncedAt,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }

    return {
      ok: true,
      syncedLogins: pendingLogins.length,
      syncedScores: pendingScores.length,
      sheetMeta: updatedMeta,
    };
  },

  unlinkSheet: async () => {
    saveLocalSheetMeta(null);
    if (isTeacherAdmin()) {
      await deleteDoc(doc(db, 'sheetConfig', 'main')).catch(() => {});
    }
    return { ok: true };
  },
};
