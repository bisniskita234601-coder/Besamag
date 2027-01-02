import { useEffect, useState } from 'react';
import { LogOut, Settings, X } from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  LoginLogRecord,
  PlayerProfile,
  PlayerSettings,
  ScoreLogRecord,
  SheetMetadata,
} from '../shared/types';
import { api, getAuthMode, LevelWithQuestions, setSessionToken } from './lib/api';
import { DEVELOPER_NAME } from './lib/assets';
import { isTeacherAdmin, testConnection } from './lib/firebase';
import {
  consumeGoogleRedirectResult,
  getGoogleAccessToken,
  initGoogleWorkspaceAuth,
} from './lib/googleSheetsAuth';
import { mpClient } from './lib/multiplayer';
import { audioEngine } from './game/AudioEngine';
import { AuthScreen } from './components/AuthScreen';
import { ProfileSetupModal } from './components/ProfileSetupModal';
import { MaterialsView } from './components/MaterialsView';
import { LevelSelectView } from './components/LevelSelectView';
import { TasksView } from './components/TasksView';
import { LeaderboardView } from './components/LeaderboardView';
import { ProfileView } from './components/ProfileView';
import { TeacherDashboard } from './components/TeacherDashboard';
import { SettingsModal } from './components/SettingsModal';
import { GameStage } from './components/GameStage';

type MainTab = 'materials' | 'levels' | 'tasks' | 'leaderboard' | 'profile';

interface ToastState {
  message: string;
  tone: 'info' | 'success' | 'error';
}

export default function App() {
  const [user, setUser] = useState<PlayerProfile | null>(null);
  const [isTeacher, setIsTeacher] = useState(false);
  const [levels, setLevels] = useState<LevelWithQuestions[]>([]);
  const [sheetMeta, setSheetMeta] = useState<SheetMetadata | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('materials');
  const [settings, setSettings] = useState<PlayerSettings>({ ...DEFAULT_SETTINGS });
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [selectedRoomMode, setSelectedRoomMode] = useState<'level' | 'lobby'>('level');
  const [customRoomCode, setCustomRoomCode] = useState('kelas-7a');
  const [playingSession, setPlayingSession] = useState<{
    level: LevelWithQuestions;
    roomId: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (message: string, tone: 'info' | 'success' | 'error' = 'info') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4200);
  };

  useEffect(() => {
    testConnection().catch(() => {});
    api
      .getLevels()
      .then((res) => setLevels(res.levels))
      .catch(() => {});
    api
      .getSheetMeta()
      .then((res) => setSheetMeta(res.sheetMeta))
      .catch(() => {});
    const unsubAuth = initGoogleWorkspaceAuth();
    consumeGoogleRedirectResult()
      .then(async (redirectUser) => {
        if (redirectUser) {
          const res = await api.loginWithGoogle(redirectUser);
          if (res) {
            setSessionToken(res.token);
            await handleAuthenticated(res.user, res.loginLog, res.sheetMeta);
          }
        }
      })
      .catch((err) => {
        showToast(
          err instanceof Error ? err.message : 'Gagal menyelesaikan login Google.',
          'error'
        );
      });
    return () => {
      unsubAuth();
      audioEngine.stopBgm();
      mpClient.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAuthenticated = async (
    loggedInUser: PlayerProfile,
    loginLog: LoginLogRecord,
    meta: SheetMetadata | null
  ) => {
    const teacherMode = isTeacherAdmin() || loggedInUser.role === 'guru';
    setIsTeacher(teacherMode);
    setUser(loggedInUser);
    setSettings(loggedInUser.settings || { ...DEFAULT_SETTINGS });
    audioEngine.updateSettings(loggedInUser.settings || { ...DEFAULT_SETTINGS });
    setSheetMeta(meta);
    setActiveTab('materials');

    const needsGoogleOnboarding =
      getAuthMode() === 'cloud' && !loggedInUser.profileCompleted;

    if (!teacherMode && !needsGoogleOnboarding) {
      mpClient.setProfile({ displayName: loggedInUser.displayName, kelas: loggedInUser.kelas });
      mpClient.connect('lobby-umum');
    }

    if (needsGoogleOnboarding) {
      showToast('Silakan lengkapi nama lengkap dan pilih peran Siswa atau Guru.', 'info');
      return;
    }

    if (getGoogleAccessToken() && meta?.spreadsheetId) {
      try {
        const res = await api.appendLoginToSheet(loginLog.id);
        setSheetMeta(res.sheetMeta);
        showToast('Waktu login otomatis tercatat ke Google Sheets.', 'success');
      } catch {
        showToast('Login berhasil. Log masuk tersimpan di antrean Rekap Sheets.', 'info');
      }
    } else {
      showToast(
        teacherMode
          ? `Selamat datang di Panel Guru, ${loggedInUser.displayName}!`
          : `Selamat datang, ${loggedInUser.displayName}!`,
        'success'
      );
    }
  };

  const handleOnboardingComplete = (updatedUser: PlayerProfile) => {
    const teacherMode = isTeacherAdmin() || updatedUser.role === 'guru';
    setIsTeacher(teacherMode);
    setUser(updatedUser);
    if (!teacherMode) {
      mpClient.setProfile({ displayName: updatedUser.displayName, kelas: updatedUser.kelas });
      mpClient.connect('lobby-umum');
    }
    showToast(
      teacherMode
        ? `Identitas tersimpan. Selamat datang di Panel Guru, ${updatedUser.displayName}!`
        : `Identitas tersimpan. Selamat belajar, ${updatedUser.displayName}!`,
      'success'
    );
  };

  const handleScoreRecorded = async (scoreLog: ScoreLogRecord) => {
    if (getGoogleAccessToken() && sheetMeta?.spreadsheetId) {
      try {
        const res = await api.appendScoreToSheet(scoreLog.id);
        setSheetMeta(res.sheetMeta);
        showToast('Skor level otomatis direkam ke Google Sheets.', 'success');
      } catch {
        showToast('Skor tersimpan lokal & masuk antrean sinkronisasi Sheets.', 'info');
      }
    }
  };

  const handleSaveSettings = async (next: PlayerSettings) => {
    setSettings(next);
    audioEngine.updateSettings(next);
    if (user) {
      const res = await api.updateSettings(next);
      setUser(res.user);
      showToast('Pengaturan permainan disimpan.', 'success');
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on sign out
    }
    audioEngine.stopBgm();
    mpClient.setProfile(null);
    mpClient.disconnect();
    setSessionToken(null);
    setPlayingSession(null);
    setIsTeacher(false);
    setUser(null);
  };

  const handlePlayLevel = (level: LevelWithQuestions, roomId: string) => {
    audioEngine.playClick();
    setPlayingSession({ level, roomId });
  };

  const handleNextLevel = (nextLevelId: number) => {
    const nextLvl = levels.find((l) => l.id === nextLevelId);
    if (!nextLvl) {
      setPlayingSession(null);
      return;
    }
    const roomId =
      selectedRoomMode === 'lobby' && customRoomCode
        ? `${customRoomCode}-l${nextLvl.id}`
        : `level-${nextLvl.id}`;
    setPlayingSession({ level: nextLvl, roomId });
  };

  if (!user) {
    return (
      <>
        <AuthScreen onAuthenticated={handleAuthenticated} />
        {toast && <ToastBanner toast={toast} onClose={() => setToast(null)} />}
      </>
    );
  }

  // Mandatory post-Google-login onboarding: require full name & Siswa / Guru role
  if (getAuthMode() === 'cloud' && !user.profileCompleted) {
    return (
      <>
        <ProfileSetupModal
          user={user}
          onComplete={handleOnboardingComplete}
          onLogout={handleLogout}
        />
        {toast && <ToastBanner toast={toast} onClose={() => setToast(null)} />}
      </>
    );
  }

  // Dedicated Teacher Admin Dashboard (NOT for playing games)
  if (isTeacher) {
    return (
      <>
        <TeacherDashboard
          teacher={user}
          sheetMeta={sheetMeta}
          onSheetMetaChange={setSheetMeta}
          onOpenSettings={() => setSettingsOpen(true)}
          onLogout={handleLogout}
          onNotify={showToast}
        />
        {settingsOpen && (
          <SettingsModal
            user={user}
            settings={settings}
            onChange={setSettings}
            onSave={handleSaveSettings}
            onClose={() => setSettingsOpen(false)}
            onNotify={showToast}
          />
        )}
        {toast && <ToastBanner toast={toast} onClose={() => setToast(null)} />}
      </>
    );
  }

  // Full-Viewport 3D Game Arena Mode
  if (playingSession) {
    return (
      <>
        <GameStage
          level={playingSession.level}
          roomId={playingSession.roomId}
          user={user}
          settings={settings}
          onUserUpdate={setUser}
          onScoreRecorded={handleScoreRecorded}
          onOpenSettings={() => setSettingsOpen(true)}
          onExit={() => {
            audioEngine.stopBgm();
            mpClient.switchRoom('lobby-umum');
            setPlayingSession(null);
          }}
          onNextLevel={handleNextLevel}
        />
        {settingsOpen && (
          <SettingsModal
            user={user}
            settings={settings}
            onChange={setSettings}
            onSave={handleSaveSettings}
            onClose={() => setSettingsOpen(false)}
            onNotify={showToast}
          />
        )}
        {toast && <ToastBanner toast={toast} onClose={() => setToast(null)} />}
      </>
    );
  }

  // Student Workspace Shell — Separated Materi, Level (Game), Tugas, Peringkat, Profil
  const navItems: Array<{ id: MainTab; label: string }> = [
    { id: 'materials', label: 'Materi' },
    { id: 'levels', label: 'Level' },
    { id: 'tasks', label: 'Tugas' },
    { id: 'leaderboard', label: 'Peringkat' },
    { id: 'profile', label: 'Profil' },
  ];

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col">
      <header className="sticky top-0 z-30 bg-white border-b border-[#DCE5F0]">
        <div className="max-w-[1240px] mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('materials')}
            className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            BESAMAG
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setActiveTab(item.id);
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  activeTab === item.id
                    ? 'text-[#0284C7] border-[#0284C7] font-semibold'
                    : 'text-[#475569] border-transparent hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setSettingsOpen(true);
              }}
              className="h-9 px-4 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              Pengaturan
            </button>
          </div>
        </div>

        {/* Mobile Secondary Tab Bar */}
        <div className="md:hidden border-t border-[#E2E8F0] px-3 py-1.5 flex items-center gap-1 overflow-x-auto bg-[#F8FAFC]">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 ${
                activeTab === item.id
                  ? 'bg-white text-[#0284C7] shadow-sm'
                  : 'text-[#475569]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 md:px-8 py-8">
        {activeTab === 'materials' && (
          <MaterialsView
            user={user}
            onUserUpdate={setUser}
            onNotify={showToast}
            onGoToTasks={() => setActiveTab('tasks')}
          />
        )}

        {activeTab === 'levels' && (
          <LevelSelectView
            levels={levels}
            user={user}
            onPlayLevel={handlePlayLevel}
            selectedRoomMode={selectedRoomMode}
            customRoomCode={customRoomCode}
            onRoomModeChange={setSelectedRoomMode}
            onCustomRoomChange={setCustomRoomCode}
          />
        )}

        {activeTab === 'tasks' && <TasksView user={user} onNotify={showToast} />}

        {activeTab === 'leaderboard' && <LeaderboardView currentUserId={user.id} />}

        {activeTab === 'profile' && (
          <div className="space-y-6">
            <ProfileView
              user={user}
              onUserUpdate={(nextUser) => {
                setUser(nextUser);
                mpClient.setProfile({ displayName: nextUser.displayName, kelas: nextUser.kelas });
              }}
              onNotify={showToast}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleLogout}
                className="h-10 px-4 rounded-xl border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Keluar dari Akun ({user.username})
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white py-5 px-4 md:px-8">
        <div className="max-w-[1240px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>BESAMAG · Media Pembelajaran Informatika MTsN 1 Pasuruan</span>
          <span>
            Dikembangkan oleh <strong className="text-[#0F172A]">{DEVELOPER_NAME}</strong>
          </span>
        </div>
      </footer>

      {settingsOpen && (
        <SettingsModal
          user={user}
          settings={settings}
          onChange={setSettings}
          onSave={handleSaveSettings}
          onClose={() => setSettingsOpen(false)}
          onNotify={showToast}
        />
      )}

      {toast && <ToastBanner toast={toast} onClose={() => setToast(null)} />}
    </div>
  );
}

function ToastBanner({ toast, onClose }: { toast: ToastState; onClose: () => void }) {
  const colors =
    toast.tone === 'success'
      ? 'bg-[#065F46] text-white border-[#059669]'
      : toast.tone === 'error'
      ? 'bg-[#991B1B] text-white border-[#DC2626]'
      : 'bg-[#0F172A] text-white border-white/15';

  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-[60] max-w-sm rounded-xl border px-4 py-3 text-sm font-medium shadow-lg flex items-center gap-3 ${colors}`}
    >
      <span className="flex-1">{toast.message}</span>
      <button type="button" onClick={onClose} className="opacity-80 hover:opacity-100 cursor-pointer">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
