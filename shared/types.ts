export type CharacterStyle = 'explorer' | 'coder' | 'robot';
export type CharacterAccessory = 'none' | 'glasses' | 'headphones' | 'cap' | 'antenna';

export interface CharacterCustomization {
  style: CharacterStyle;
  skinColor: string;
  outfitColor: string;
  hairColor: string;
  accentColor: string;
  accessory: CharacterAccessory;
}

export interface PlayerSettings {
  masterVolume: number; // 0 to 100
  sfxVolume: number; // 0 to 100
  bgmVolume: number; // 0 to 100
  gameSpeed: number; // 0.6 to 1.5
  muted: boolean;
}

export interface LevelProgressRecord {
  levelId: number;
  bestScore: number;
  correctCount: number;
  totalQuestions: number;
  stars: number; // 1 to 3
  shardsCollected: number;
  completedAt: string;
}

export type UserRole = 'siswa' | 'guru';

export interface PlayerProfile {
  id: string;
  username: string;
  displayName: string;
  kelas: string; // e.g., "VII A", "VIII B", "Guru MTsN 1 Pasuruan"
  role?: UserRole;
  nomorInduk?: string;
  profileCompleted?: boolean;
  avatarId: string;
  customAvatarUrl: string | null;
  customization: CharacterCustomization;
  settings: PlayerSettings;
  totalScore: number;
  xp: number;
  unlockedLevel: number;
  completedLevels: Record<number, LevelProgressRecord>;
  readModules?: string[];
  loginCount: number;
  lastLoginAt: string;
  createdAt: string;
}

export interface StudyModuleSection {
  title: string;
  paragraphs: string[];
  keyPoints: string[];
  example?: string;
}

export interface StudyGlossaryItem {
  term: string;
  definition: string;
}

export interface StudyModule {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  gradeTag: 'Kelas VII' | 'Kelas VIII' | 'Kelas IX' | 'Kelas VII–VIII' | 'Kelas VII–IX' | 'Kelas VIII–IX';
  estimatedMinutes: number;
  accentHex: string;
  summary: string;
  sections: StudyModuleSection[];
  glossary: StudyGlossaryItem[];
  madrasahTip: string;
}

export interface TaskAssignment {
  id: string;
  title: string;
  moduleId: string;
  moduleTitle: string;
  targetKelas: string;
  description: string;
  dueDate: string;
  createdAtIso: string;
  createdByEmail?: string;
}

export interface TaskSubmission {
  id: string;
  taskId: string;
  taskTitle: string;
  userId: string;
  username: string;
  displayName: string;
  kelas: string;
  answerText: string;
  attachmentUrl: string;
  status: 'TERKUMPUL' | 'DINILAI';
  score: number | null;
  teacherFeedback: string;
  submittedAtIso: string;
  submittedAtWib: string;
  gradedAtIso: string | null;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  username: string;
  displayName: string;
  kelas: string;
  avatarId: string;
  customAvatarUrl: string | null;
  totalScore: number;
  xp: number;
  completedCount: number;
  totalStars: number;
  characterStyle: CharacterStyle;
  outfitColor: string;
  lastLoginAt: string;
}

export interface LoginLogRecord {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  kelas: string;
  loginTimeIso: string;
  loginTimeWib: string;
  userAgent: string;
  sheetSynced: boolean;
}

export interface ScoreLogRecord {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  kelas: string;
  levelId: number;
  levelTitle: string;
  topic: string;
  correctCount: number;
  totalQuestions: number;
  shardsCollected: number;
  levelScore: number;
  totalScore: number;
  status: 'LULUS' | 'MENGULANG';
  recordedAtIso: string;
  recordedAtWib: string;
  sheetSynced: boolean;
}

export interface SheetMetadata {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  lastSyncedAt: string | null;
  connectedByEmail?: string | null;
}

export interface MultiplayerPlayerState {
  id: string;
  username: string;
  displayName: string;
  kelas: string;
  avatarId: string;
  customization: CharacterCustomization;
  roomId: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  moving: boolean;
  jumping: boolean;
  status: 'idle' | 'exploring' | 'quiz' | 'completed';
  emote: 'none' | 'wave' | 'cheer' | 'idea';
  emoteAt: number;
  totalScore: number;
}

export interface RoomChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  displayName: string;
  kelas: string;
  text: string;
  timestamp: string;
}

export interface QuizQuestionPublic {
  id: string;
  kioskIndex: number;
  prompt: string;
  options: string[];
  difficulty: 'Mudah' | 'Sedang' | 'Tantangan';
  hint: string;
}

export interface StudyMaterialSection {
  title: string;
  summary: string;
  keyPoints: string[];
  example?: string;
}

export interface GameLevelMeta {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  gradeTag: string;
  topic: string;
  theme: 'logic' | 'hardware' | 'network' | 'algorithm' | 'data';
  accentHex: string;
  groundHex: string;
  skyTopHex: string;
  skyHorizonHex: string;
  fogHex: string;
  materials: StudyMaterialSection[];
  questionCount: number;
  passingScorePercent: number;
}

export const DEFAULT_CUSTOMIZATION: CharacterCustomization = {
  style: 'explorer',
  skinColor: '#F1C29B',
  outfitColor: '#0284C7',
  hairColor: '#1E293B',
  accentColor: '#F59E0B',
  accessory: 'glasses',
};

export const DEFAULT_SETTINGS: PlayerSettings = {
  masterVolume: 75,
  sfxVolume: 85,
  bgmVolume: 45,
  gameSpeed: 1.0,
  muted: false,
};

export function formatWib(isoDate: string): string {
  try {
    const date = new Date(isoDate);
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date) + ' WIB';
  } catch {
    return isoDate;
  }
}
