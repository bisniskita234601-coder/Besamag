import {
  CharacterCustomization,
  GameLevelMeta,
  LeaderboardEntry,
  LoginLogRecord,
  PlayerProfile,
  PlayerSettings,
  QuizQuestionPublic,
  ScoreLogRecord,
  SheetMetadata,
} from '../../shared/types';
import { getGoogleAccessToken } from './googleSheetsAuth';

export interface LevelWithQuestions extends GameLevelMeta {
  questions: QuizQuestionPublic[];
}

// Session token held purely in JS memory (never localStorage/sessionStorage)
let sessionToken: string | null = null;

export function setSessionToken(token: string | null) {
  sessionToken = token;
}

export function getSessionToken(): string | null {
  return sessionToken;
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string>) || {}),
  };
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }
  const googleToken = getGoogleAccessToken();
  if (googleToken) {
    headers['x-google-access-token'] = googleToken;
  }

  const res = await fetch(path, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status}).`);
  }
  return data;
}

export const api = {
  register: (payload: {
    username: string;
    password: string;
    displayName: string;
    kelas: string;
  }) =>
    apiRequest<{
      token: string;
      user: PlayerProfile;
      loginLog: LoginLogRecord;
      sheetMeta: SheetMetadata | null;
    }>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),

  login: (payload: { username: string; password: string }) =>
    apiRequest<{
      token: string;
      user: PlayerProfile;
      loginLog: LoginLogRecord;
      sheetMeta: SheetMetadata | null;
    }>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),

  logout: () => apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () => apiRequest<{ user: PlayerProfile; sheetMeta: SheetMetadata | null }>('/api/auth/me'),

  updateProfile: (payload: {
    displayName?: string;
    kelas?: string;
    avatarId?: string;
    customAvatarUrl?: string | null;
    customization?: CharacterCustomization;
  }) =>
    apiRequest<{ user: PlayerProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updateSettings: (settings: PlayerSettings) =>
    apiRequest<{ user: PlayerProfile }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  getLevels: () => apiRequest<{ levels: LevelWithQuestions[] }>('/api/levels'),

  checkQuizAnswer: (questionId: string, selectedIndex: number) =>
    apiRequest<{
      questionId: string;
      correct: boolean;
      correctIndex: number;
      explanation: string;
    }>('/api/quiz/check', {
      method: 'POST',
      body: JSON.stringify({ questionId, selectedIndex }),
    }),

  submitLevelProgress: (payload: {
    levelId: number;
    answers: Record<string, number>;
    shardsCollected: number;
  }) =>
    apiRequest<{
      passed: boolean;
      correctCount: number;
      totalQuestions: number;
      accuracyPercent: number;
      stars: number;
      levelScore: number;
      shardsCollected: number;
      scoreLog: ScoreLogRecord;
      user: PlayerProfile;
    }>('/api/progress/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getLeaderboard: () =>
    apiRequest<{ entries: LeaderboardEntry[]; onlineCount: number; updatedAt: string }>(
      '/api/leaderboard'
    ),

  getLogs: () =>
    apiRequest<{
      loginLogs: LoginLogRecord[];
      scoreLogs: ScoreLogRecord[];
      unsyncedLogins: number;
      unsyncedScores: number;
      sheetMeta: SheetMetadata | null;
    }>('/api/logs'),

  // Google Sheets sync routes
  getSheetMeta: () => apiRequest<{ sheetMeta: SheetMetadata | null }>('/api/sheets/meta'),

  initSheet: (payload: { existingSpreadsheetId?: string; connectedByEmail?: string | null }) =>
    apiRequest<{ sheetMeta: SheetMetadata }>('/api/sheets/init', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  appendLoginToSheet: (logId: string) =>
    apiRequest<{ ok: boolean; sheetMeta: SheetMetadata }>('/api/sheets/append-login', {
      method: 'POST',
      body: JSON.stringify({ logId }),
    }),

  appendScoreToSheet: (logId: string) =>
    apiRequest<{ ok: boolean; sheetMeta: SheetMetadata }>('/api/sheets/append-score', {
      method: 'POST',
      body: JSON.stringify({ logId }),
    }),

  syncAllToSheet: () =>
    apiRequest<{
      ok: boolean;
      syncedLogins: number;
      syncedScores: number;
      sheetMeta: SheetMetadata;
    }>('/api/sheets/sync-all', { method: 'POST' }),

  unlinkSheet: () => apiRequest<{ ok: boolean }>('/api/sheets/unlink', { method: 'POST' }),
};
