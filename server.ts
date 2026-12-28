import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import { GAME_LEVELS, getLevelById, getPublicQuestionsForLevel, QUIZ_BANK } from './shared/curriculum';
import {
  CharacterAccessory,
  CharacterStyle,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_SETTINGS,
  formatWib,
  LeaderboardEntry,
  LoginLogRecord,
  MultiplayerPlayerState,
  RoomChatMessage,
  ScoreLogRecord,
} from './shared/types';
import {
  appendLoginRows,
  appendScoreRows,
  findOrCreateSpreadsheet,
  isValidSpreadsheetId,
} from './server/sheets';
import {
  hashPassword,
  isValidCustomAvatar,
  loadDb,
  sanitizeHexColor,
  saveDb,
  StoredUser,
  toPublicProfile,
  verifyPassword,
} from './server/storage';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// In-memory session token store (token -> userId, expiresAt)
const sessions = new Map<string, { userId: string; expiresAt: number }>();
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function createSessionToken(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { userId, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function getAuthenticatedUser(req: Request): StoredUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  const sess = sessions.get(token);
  if (!sess) return null;
  if (sess.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  const db = loadDb();
  return db.users.find((u) => u.id === sess.userId) ?? null;
}

function getUserByToken(token: string | undefined): StoredUser | null {
  if (!token) return null;
  const sess = sessions.get(token);
  if (!sess || sess.expiresAt < Date.now()) {
    if (sess) sessions.delete(token);
    return null;
  }
  const db = loadDb();
  return db.users.find((u) => u.id === sess.userId) ?? null;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Sesi tidak valid. Silakan masuk kembali.' });
    return;
  }
  (req as Request & { currentUser: StoredUser }).currentUser = user;
  next();
}

function getGoogleBearerToken(req: Request): string | null {
  const token = req.headers['x-google-access-token'];
  if (typeof token === 'string' && token.length > 20) return token.trim();
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ya29.')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function buildLeaderboard(): LeaderboardEntry[] {
  const db = loadDb();
  return db.users
    .map((u) => {
      const records = Object.values(u.completedLevels || {});
      const totalStars = records.reduce((acc, r) => acc + (r.stars || 0), 0);
      return {
        rank: 0,
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        kelas: u.kelas,
        avatarId: u.avatarId,
        customAvatarUrl: u.customAvatarUrl,
        totalScore: u.totalScore,
        xp: u.xp,
        completedCount: records.length,
        totalStars,
        characterStyle: u.customization?.style || 'explorer',
        outfitColor: u.customization?.outfitColor || '#0284C7',
        lastLoginAt: u.lastLoginAt,
      };
    })
    .sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
      return b.xp - a.xp;
    })
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

function sanitizeRoomId(raw: unknown): string {
  if (typeof raw !== 'string') return 'lobby-umum';
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32);
  return cleaned || 'lobby-umum';
}

// ---------- Real-Time WebSocket Room Manager ----------
interface ConnectedClient {
  ws: WebSocket;
  userId: string;
  roomId: string;
  player: MultiplayerPlayerState;
}

const roomClients = new Map<string, Set<ConnectedClient>>();
const roomChatHistory = new Map<string, RoomChatMessage[]>();
const allConnectedClients = new Set<ConnectedClient>();

function broadcastToRoom(roomId: string, payload: Record<string, unknown>, exclude?: ConnectedClient) {
  const set = roomClients.get(roomId);
  if (!set) return;
  const serialized = JSON.stringify(payload);
  for (const client of set) {
    if (exclude && client === exclude) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(serialized);
    }
  }
}

function broadcastGlobal(payload: Record<string, unknown>) {
  const serialized = JSON.stringify(payload);
  for (const client of allConnectedClients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(serialized);
    }
  }
}

function getRoomPlayersList(roomId: string): MultiplayerPlayerState[] {
  const set = roomClients.get(roomId);
  if (!set) return [];
  return Array.from(set).map((c) => c.player);
}

function leaveCurrentRoom(client: ConnectedClient) {
  const set = roomClients.get(client.roomId);
  if (set) {
    set.delete(client);
    broadcastToRoom(client.roomId, {
      type: 'player:left',
      playerId: client.userId,
      roomId: client.roomId,
    });
    if (set.size === 0) {
      roomClients.delete(client.roomId);
    }
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers (no X-Frame-Options because AI Studio runs in iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, time: new Date().toISOString(), onlinePlayers: allConnectedClients.size });
  });

  // ---------- AUTH ROUTES ----------
  app.post('/api/auth/register', (req, res) => {
    const { username, password, displayName, kelas } = req.body ?? {};
    const cleanUsername = typeof username === 'string' ? username.trim() : '';
    const cleanPassword = typeof password === 'string' ? password : '';
    const cleanDisplayName = typeof displayName === 'string' ? displayName.trim() : cleanUsername;
    const cleanKelas = typeof kelas === 'string' ? kelas.trim().slice(0, 20) : 'VII SMP';

    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(cleanUsername)) {
      res.status(400).json({
        error: 'Username harus 3–24 karakter (huruf, angka, titik, garis bawah, atau strip).',
      });
      return;
    }
    if (cleanPassword.length < 6 || cleanPassword.length > 128) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }
    if (cleanDisplayName.length < 2 || cleanDisplayName.length > 40) {
      res.status(400).json({ error: 'Nama tampilan harus 2–40 karakter.' });
      return;
    }

    const db = loadDb();
    const usernameLower = cleanUsername.toLowerCase();
    if (db.users.some((u) => u.usernameLower === usernameLower)) {
      res.status(409).json({ error: 'Username sudah terdaftar. Silakan gunakan username lain.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const { hash, salt } = hashPassword(cleanPassword);
    const newUser: StoredUser = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      username: cleanUsername,
      usernameLower,
      passwordHash: hash,
      passwordSalt: salt,
      displayName: cleanDisplayName,
      kelas: cleanKelas || 'VII SMP',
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
    };

    const loginLog: LoginLogRecord = {
      id: `log_${crypto.randomBytes(8).toString('hex')}`,
      userId: newUser.id,
      username: newUser.username,
      displayName: newUser.displayName,
      kelas: newUser.kelas,
      loginTimeIso: nowIso,
      loginTimeWib: formatWib(nowIso),
      userAgent: String(req.headers['user-agent'] || 'Browser').slice(0, 140),
      sheetSynced: false,
    };

    db.users.push(newUser);
    db.loginLogs.unshift(loginLog);
    if (db.loginLogs.length > 500) db.loginLogs = db.loginLogs.slice(0, 500);
    saveDb(db);

    const token = createSessionToken(newUser.id);
    broadcastGlobal({ type: 'leaderboard:updated' });
    res.status(201).json({
      token,
      user: toPublicProfile(newUser),
      loginLog,
      sheetMeta: db.sheetMeta,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body ?? {};
    const cleanUsername = typeof username === 'string' ? username.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password : '';

    if (!cleanUsername || !cleanPassword) {
      res.status(400).json({ error: 'Username dan kata sandi wajib diisi.' });
      return;
    }

    const db = loadDb();
    const user = db.users.find((u) => u.usernameLower === cleanUsername);
    if (!user || !verifyPassword(cleanPassword, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'Username atau kata sandi tidak sesuai.' });
      return;
    }

    const nowIso = new Date().toISOString();
    user.loginCount = (user.loginCount || 0) + 1;
    user.lastLoginAt = nowIso;

    const loginLog: LoginLogRecord = {
      id: `log_${crypto.randomBytes(8).toString('hex')}`,
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      kelas: user.kelas,
      loginTimeIso: nowIso,
      loginTimeWib: formatWib(nowIso),
      userAgent: String(req.headers['user-agent'] || 'Browser').slice(0, 140),
      sheetSynced: false,
    };

    db.loginLogs.unshift(loginLog);
    if (db.loginLogs.length > 500) db.loginLogs = db.loginLogs.slice(0, 500);
    saveDb(db);

    const token = createSessionToken(user.id);
    res.json({
      token,
      user: toPublicProfile(user),
      loginLog,
      sheetMeta: db.sheetMeta,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      sessions.delete(header.slice(7).trim());
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const user = (req as Request & { currentUser: StoredUser }).currentUser;
    const db = loadDb();
    res.json({ user: toPublicProfile(user), sheetMeta: db.sheetMeta });
  });

  // ---------- PROFILE & SETTINGS ----------
  app.put('/api/profile', requireAuth, (req, res) => {
    const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
    const { displayName, kelas, avatarId, customAvatarUrl, customization } = req.body ?? {};
    const db = loadDb();
    const user = db.users.find((u) => u.id === currentUser.id);
    if (!user) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    if (typeof displayName === 'string') {
      const trimmed = displayName.trim();
      if (trimmed.length >= 2 && trimmed.length <= 40) {
        user.displayName = trimmed;
      }
    }
    if (typeof kelas === 'string') {
      const trimmed = kelas.trim().slice(0, 20);
      if (trimmed) user.kelas = trimmed;
    }
    if (typeof avatarId === 'string' && ['cyber', 'coder', 'robot'].includes(avatarId)) {
      user.avatarId = avatarId;
    }
    if (customAvatarUrl !== undefined) {
      if (!isValidCustomAvatar(customAvatarUrl)) {
        res.status(400).json({ error: 'Format atau ukuran foto profil tidak valid (maks 350KB JPG/PNG/WebP).' });
        return;
      }
      user.customAvatarUrl = customAvatarUrl ? String(customAvatarUrl) : null;
    }
    if (customization && typeof customization === 'object') {
      const allowedStyles: CharacterStyle[] = ['explorer', 'coder', 'robot'];
      const allowedAcc: CharacterAccessory[] = ['none', 'glasses', 'headphones', 'cap', 'antenna'];
      const nextStyle = allowedStyles.includes(customization.style)
        ? customization.style
        : user.customization.style;
      const nextAcc = allowedAcc.includes(customization.accessory)
        ? customization.accessory
        : user.customization.accessory;
      user.customization = {
        style: nextStyle,
        accessory: nextAcc,
        skinColor: sanitizeHexColor(customization.skinColor, user.customization.skinColor),
        outfitColor: sanitizeHexColor(customization.outfitColor, user.customization.outfitColor),
        hairColor: sanitizeHexColor(customization.hairColor, user.customization.hairColor),
        accentColor: sanitizeHexColor(customization.accentColor, user.customization.accentColor),
      };
    }

    saveDb(db);

    // Sync avatar update to connected multiplayer clients
    for (const c of allConnectedClients) {
      if (c.userId === user.id) {
        c.player.displayName = user.displayName;
        c.player.kelas = user.kelas;
        c.player.avatarId = user.avatarId;
        c.player.customization = { ...user.customization };
        broadcastToRoom(c.roomId, {
          type: 'player:updated',
          player: c.player,
        });
      }
    }
    broadcastGlobal({ type: 'leaderboard:updated' });

    res.json({ user: toPublicProfile(user) });
  });

  app.put('/api/settings', requireAuth, (req, res) => {
    const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
    const { masterVolume, sfxVolume, bgmVolume, gameSpeed, muted } = req.body ?? {};
    const db = loadDb();
    const user = db.users.find((u) => u.id === currentUser.id);
    if (!user) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    const clamp = (val: unknown, min: number, max: number, fallback: number) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, n));
    };

    user.settings = {
      masterVolume: Math.round(clamp(masterVolume, 0, 100, user.settings.masterVolume)),
      sfxVolume: Math.round(clamp(sfxVolume, 0, 100, user.settings.sfxVolume)),
      bgmVolume: Math.round(clamp(bgmVolume, 0, 100, user.settings.bgmVolume)),
      gameSpeed: Number(clamp(gameSpeed, 0.6, 1.5, user.settings.gameSpeed).toFixed(2)),
      muted: typeof muted === 'boolean' ? muted : user.settings.muted,
    };

    saveDb(db);
    res.json({ user: toPublicProfile(user) });
  });

  // ---------- LEVELS & QUIZZES ----------
  app.get('/api/levels', (_req, res) => {
    const levels = GAME_LEVELS.map((lvl) => ({
      ...lvl,
      questions: getPublicQuestionsForLevel(lvl.id),
    }));
    res.json({ levels });
  });

  app.post('/api/quiz/check', requireAuth, (req, res) => {
    const { questionId, selectedIndex } = req.body ?? {};
    const question = QUIZ_BANK.find((q) => q.id === questionId);
    if (!question) {
      res.status(404).json({ error: 'Soal tidak ditemukan.' });
      return;
    }
    const idx = Number(selectedIndex);
    const correct = Number.isInteger(idx) && idx === question.correctIndex;
    res.json({
      questionId: question.id,
      correct,
      correctIndex: question.correctIndex,
      explanation: question.explanation,
    });
  });

  app.post('/api/progress/submit', requireAuth, (req, res) => {
    const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
    const { levelId, answers, shardsCollected } = req.body ?? {};
    const numericLevelId = Number(levelId);
    const levelMeta = getLevelById(numericLevelId);
    if (!levelMeta) {
      res.status(400).json({ error: 'Level tidak valid.' });
      return;
    }

    const levelQuestions = QUIZ_BANK.filter((q) => q.levelId === numericLevelId);
    const answerMap = answers && typeof answers === 'object' ? (answers as Record<string, unknown>) : {};
    let correctCount = 0;
    for (const q of levelQuestions) {
      const selected = Number(answerMap[q.id]);
      if (Number.isInteger(selected) && selected === q.correctIndex) {
        correctCount += 1;
      }
    }

    const totalQuestions = levelQuestions.length;
    const cleanShards = Math.max(0, Math.min(20, Math.round(Number(shardsCollected) || 0)));
    const accuracyPercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const passed = accuracyPercent >= levelMeta.passingScorePercent;

    // Score formula: 200 per correct quiz + 35 per Data Keping + 150 perfect bonus
    const levelScore =
      correctCount * 200 + cleanShards * 35 + (correctCount === totalQuestions ? 150 : 0);
    const stars =
      accuracyPercent >= 100 ? 3 : accuracyPercent >= 75 ? 2 : passed ? 1 : 0;

    const db = loadDb();
    const user = db.users.find((u) => u.id === currentUser.id);
    if (!user) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const prev = user.completedLevels[numericLevelId];
    const shouldReplace =
      !prev || levelScore > prev.bestScore || stars > prev.stars || cleanShards > prev.shardsCollected;

    if (shouldReplace && passed) {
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

    // Recompute authoritative totalScore from best level scores
    user.totalScore = Object.values(user.completedLevels).reduce(
      (sum, r) => sum + (r.bestScore || 0),
      0
    );
    user.xp = (user.xp || 0) + Math.round(levelScore * 0.6);

    const scoreLog: ScoreLogRecord = {
      id: `scr_${crypto.randomBytes(8).toString('hex')}`,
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

    db.scoreLogs.unshift(scoreLog);
    if (db.scoreLogs.length > 500) db.scoreLogs = db.scoreLogs.slice(0, 500);
    saveDb(db);

    broadcastGlobal({ type: 'leaderboard:updated' });

    res.json({
      passed,
      correctCount,
      totalQuestions,
      accuracyPercent,
      stars,
      levelScore,
      shardsCollected: cleanShards,
      scoreLog,
      user: toPublicProfile(user),
    });
  });

  // ---------- LEADERBOARD & LOGS ----------
  app.get('/api/leaderboard', (_req, res) => {
    res.json({
      entries: buildLeaderboard(),
      onlineCount: allConnectedClients.size,
      updatedAt: new Date().toISOString(),
    });
  });

  app.get('/api/logs', requireAuth, (_req, res) => {
    const db = loadDb();
    res.json({
      loginLogs: db.loginLogs.slice(0, 100),
      scoreLogs: db.scoreLogs.slice(0, 100),
      unsyncedLogins: db.loginLogs.filter((l) => !l.sheetSynced).length,
      unsyncedScores: db.scoreLogs.filter((s) => !s.sheetSynced).length,
      sheetMeta: db.sheetMeta,
    });
  });

  // ---------- GOOGLE SHEETS & DRIVE SYNC ROUTES ----------
  app.get('/api/sheets/meta', (_req, res) => {
    const db = loadDb();
    res.json({ sheetMeta: db.sheetMeta });
  });

  app.post('/api/sheets/init', async (req, res) => {
    const googleToken = getGoogleBearerToken(req);
    if (!googleToken) {
      res.status(401).json({ error: 'Token Google tidak tersedia. Silakan masuk dengan Google.' });
      return;
    }
    try {
      const db = loadDb();
      const { existingSpreadsheetId, connectedByEmail } = req.body ?? {};
      const preferredId = isValidSpreadsheetId(existingSpreadsheetId)
        ? existingSpreadsheetId
        : db.sheetMeta?.spreadsheetId;

      const meta = await findOrCreateSpreadsheet(
        googleToken,
        preferredId,
        typeof connectedByEmail === 'string' ? connectedByEmail : db.sheetMeta?.connectedByEmail
      );
      db.sheetMeta = meta;
      saveDb(db);
      res.json({ sheetMeta: meta });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghubungkan Google Sheets.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/sheets/append-login', async (req, res) => {
    const googleToken = getGoogleBearerToken(req);
    if (!googleToken) {
      res.status(401).json({ error: 'Token Google tidak tersedia.' });
      return;
    }
    const db = loadDb();
    if (!db.sheetMeta?.spreadsheetId) {
      res.status(400).json({ error: 'Spreadsheet belum diinisialisasi.' });
      return;
    }
    const { logId } = req.body ?? {};
    const targetLog = db.loginLogs.find((l) => l.id === logId);
    if (!targetLog) {
      res.status(404).json({ error: 'Catatan login tidak ditemukan.' });
      return;
    }
    try {
      await appendLoginRows(db.sheetMeta.spreadsheetId, googleToken, [targetLog]);
      targetLog.sheetSynced = true;
      db.sheetMeta.lastSyncedAt = new Date().toISOString();
      saveDb(db);
      res.json({ ok: true, sheetMeta: db.sheetMeta });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mengirim log login ke Sheets.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/sheets/append-score', async (req, res) => {
    const googleToken = getGoogleBearerToken(req);
    if (!googleToken) {
      res.status(401).json({ error: 'Token Google tidak tersedia.' });
      return;
    }
    const db = loadDb();
    if (!db.sheetMeta?.spreadsheetId) {
      res.status(400).json({ error: 'Spreadsheet belum diinisialisasi.' });
      return;
    }
    const { logId } = req.body ?? {};
    const targetLog = db.scoreLogs.find((s) => s.id === logId);
    if (!targetLog) {
      res.status(404).json({ error: 'Catatan skor tidak ditemukan.' });
      return;
    }
    try {
      await appendScoreRows(db.sheetMeta.spreadsheetId, googleToken, [targetLog]);
      targetLog.sheetSynced = true;
      db.sheetMeta.lastSyncedAt = new Date().toISOString();
      saveDb(db);
      res.json({ ok: true, sheetMeta: db.sheetMeta });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mengirim skor ke Sheets.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/sheets/sync-all', async (req, res) => {
    const googleToken = getGoogleBearerToken(req);
    if (!googleToken) {
      res.status(401).json({ error: 'Token Google tidak tersedia.' });
      return;
    }
    const db = loadDb();
    if (!db.sheetMeta?.spreadsheetId) {
      res.status(400).json({ error: 'Spreadsheet belum dihubungkan.' });
      return;
    }
    const unsyncedLogins = db.loginLogs.filter((l) => !l.sheetSynced).reverse();
    const unsyncedScores = db.scoreLogs.filter((s) => !s.sheetSynced).reverse();

    try {
      if (unsyncedLogins.length > 0) {
        await appendLoginRows(db.sheetMeta.spreadsheetId, googleToken, unsyncedLogins);
        for (const l of unsyncedLogins) l.sheetSynced = true;
      }
      if (unsyncedScores.length > 0) {
        await appendScoreRows(db.sheetMeta.spreadsheetId, googleToken, unsyncedScores);
        for (const s of unsyncedScores) s.sheetSynced = true;
      }
      db.sheetMeta.lastSyncedAt = new Date().toISOString();
      saveDb(db);
      res.json({
        ok: true,
        syncedLogins: unsyncedLogins.length,
        syncedScores: unsyncedScores.length,
        sheetMeta: db.sheetMeta,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal sinkronisasi massal ke Google Sheets.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/sheets/unlink', requireAuth, (_req, res) => {
    const db = loadDb();
    db.sheetMeta = null;
    saveDb(db);
    res.json({ ok: true });
  });

  // ---------- VITE DEV MIDDLEWARE OR STATIC PROD ----------
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // ---------- WEBSOCKET MULTIPLAYER SERVER (/ws) ----------
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let client: ConnectedClient | null = null;

    ws.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(rawData)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'join') {
        const user = getUserByToken(typeof msg.token === 'string' ? msg.token : undefined);
        if (!user) {
          ws.send(JSON.stringify({ type: 'error', error: 'Autentikasi multiplayer gagal.' }));
          return;
        }
        const roomId = sanitizeRoomId(msg.roomId);

        if (client) {
          leaveCurrentRoom(client);
          allConnectedClients.delete(client);
        }

        const spawnOffset = (Math.random() - 0.5) * 4;
        const playerState: MultiplayerPlayerState = {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          kelas: user.kelas,
          avatarId: user.avatarId,
          customization: { ...DEFAULT_CUSTOMIZATION, ...user.customization },
          roomId,
          x: Number(spawnOffset.toFixed(2)),
          y: 0,
          z: Number((8 + (Math.random() - 0.5) * 2).toFixed(2)),
          rotY: Math.PI,
          moving: false,
          jumping: false,
          status: 'exploring',
          emote: 'none',
          emoteAt: 0,
          totalScore: user.totalScore,
        };

        client = { ws, userId: user.id, roomId, player: playerState };
        allConnectedClients.add(client);

        let roomSet = roomClients.get(roomId);
        if (!roomSet) {
          roomSet = new Set();
          roomClients.set(roomId, roomSet);
        }
        // Idempotency guard: remove previous socket for same user in same room
        for (const existing of Array.from(roomSet)) {
          if (existing.userId === user.id && existing.ws !== ws) {
            roomSet.delete(existing);
            allConnectedClients.delete(existing);
          }
        }
        roomSet.add(client);

        ws.send(
          JSON.stringify({
            type: 'room:state',
            roomId,
            selfId: user.id,
            players: getRoomPlayersList(roomId),
            chat: (roomChatHistory.get(roomId) || []).slice(-30),
          })
        );

        broadcastToRoom(
          roomId,
          {
            type: 'player:joined',
            player: playerState,
          },
          client
        );
        return;
      }

      if (!client) return;

      if (type === 'player:move') {
        const num = (v: unknown, fb: number, min: number, max: number) => {
          const n = Number(v);
          return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
        };
        client.player.x = num(msg.x, client.player.x, -48, 48);
        client.player.y = num(msg.y, client.player.y, -2, 20);
        client.player.z = num(msg.z, client.player.z, -48, 48);
        client.player.rotY = num(msg.rotY, client.player.rotY, -Math.PI * 4, Math.PI * 4);
        client.player.moving = Boolean(msg.moving);
        client.player.jumping = Boolean(msg.jumping);

        broadcastToRoom(
          client.roomId,
          {
            type: 'player:moved',
            playerId: client.userId,
            x: client.player.x,
            y: client.player.y,
            z: client.player.z,
            rotY: client.player.rotY,
            moving: client.player.moving,
            jumping: client.player.jumping,
          },
          client
        );
        return;
      }

      if (type === 'player:emote') {
        const emote = ['wave', 'cheer', 'idea'].includes(String(msg.emote))
          ? (String(msg.emote) as 'wave' | 'cheer' | 'idea')
          : 'wave';
        client.player.emote = emote;
        client.player.emoteAt = Date.now();
        broadcastToRoom(client.roomId, {
          type: 'player:emoted',
          playerId: client.userId,
          emote,
          emoteAt: client.player.emoteAt,
        });
        return;
      }

      if (type === 'player:status') {
        const s = String(msg.status);
        if (['idle', 'exploring', 'quiz', 'completed'].includes(s)) {
          client.player.status = s as MultiplayerPlayerState['status'];
          broadcastToRoom(client.roomId, {
            type: 'player:status_changed',
            playerId: client.userId,
            status: client.player.status,
          });
        }
        return;
      }

      if (type === 'chat:send') {
        const rawText = typeof msg.text === 'string' ? msg.text.trim() : '';
        if (!rawText) return;
        const safeText = rawText.slice(0, 160);
        const chatMsg: RoomChatMessage = {
          id: `msg_${crypto.randomBytes(6).toString('hex')}`,
          roomId: client.roomId,
          senderId: client.userId,
          displayName: client.player.displayName,
          kelas: client.player.kelas,
          text: safeText,
          timestamp: new Date().toISOString(),
        };
        const hist = roomChatHistory.get(client.roomId) || [];
        hist.push(chatMsg);
        if (hist.length > 50) hist.shift();
        roomChatHistory.set(client.roomId, hist);
        broadcastToRoom(client.roomId, { type: 'chat:message', message: chatMsg });
      }
    });

    ws.on('close', () => {
      if (client) {
        leaveCurrentRoom(client);
        allConnectedClients.delete(client);
        client = null;
      }
    });

    ws.on('error', () => {
      if (client) {
        leaveCurrentRoom(client);
        allConnectedClients.delete(client);
        client = null;
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BESAMAG (MTsN 1 Pasuruan) server berjalan pada http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
