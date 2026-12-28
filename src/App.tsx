import { useEffect, useState } from 'react';
import { BookOpen, LogOut, Settings, X } from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  LoginLogRecord,
  PlayerProfile,
  PlayerSettings,
  ScoreLogRecord,
  SheetMetadata,
} from '../shared/types';
import { api, LevelWithQuestions, setSessionToken } from './lib/api';
import { testConnection } from './lib/firebase';
import { getGoogleAccessToken, initGoogleWorkspaceAuth } from './lib/googleSheetsAuth';
import { mpClient } from './lib/multiplayer';
import { audioEngine } from './game/AudioEngine';
import { AuthScreen } from './components/AuthScreen';
import { LevelSelectView } from './components/LevelSelectView';
import { LeaderboardView } from './components/LeaderboardView';
import { ProfileView } from './components/ProfileView';
import { GoogleSheetsPanel } from './components/GoogleSheetsPanel';
import { SettingsModal } from './components/SettingsModal';
import { GameStage } from './components/GameStage';

type MainTab = 'levels' | 'leaderboard' | 'profile' | 'sheets';

interface ToastState {
  message: string;
  tone: 'info' | 'success' | 'error';
}

export default function App() {
  const [user, setUser] = useState<PlayerProfile | null>(null);
  const [levels, setLevels] = useState<LevelWithQuestions[]>([]);
  const [sheetMeta, setSheetMeta] = useState<SheetMetadata | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('levels');
  const [settings, setSettings] = useState<PlayerSettings>({ ...DEFAULT_SETTINGS });
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [selectedRoomMode, setSelectedRoomMode] = useState<'level' | 'lobby'>('level');
  const [customRoomCode, setCustomRoomCode] = useState('kelas-8a');
  const [playingSession, setPlayingSession] = useState<{
    level: LevelWithQuestions;
    roomId: string;
  } | null>(null);
  const [previewMaterialLevel, setPreviewMaterialLevel] = useState<LevelWithQuestions | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (message: string, tone: 'info' | 'success' | 'error' = 'info') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4200);
  };

  // Load public level catalog + sheet metadata + workspace auth listener + Firestore check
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
    return () => {
      unsubAuth();
      audioEngine.stopBgm();
      mpClient.disconnect();
    };
  }, []);

  const handleAuthenticated = async (
    loggedInUser: PlayerProfile,
    loginLog: LoginLogRecord,
    meta: SheetMetadata | null
  ) => {
    setUser(loggedInUser);
    setSettings(loggedInUser.settings || { ...DEFAULT_SETTINGS });
    audioEngine.updateSettings(loggedInUser.settings || { ...DEFAULT_SETTINGS });
    setSheetMeta(meta);
    setActiveTab('levels');
    mpClient.setProfile({ displayName: loggedInUser.displayName, kelas: loggedInUser.kelas });
    mpClient.connect('lobby-umum');

    // Auto-log login timestamp into Google Sheets if Google token is active
    if (getGoogleAccessToken() && meta?.spreadsheetId) {
      try {
        const res = await api.appendLoginToSheet(loginLog.id);
        setSheetMeta(res.sheetMeta);
        showToast('Waktu login otomatis tercatat ke Google Sheets.', 'success');
      } catch {
        showToast('Login berhasil. Log masuk tersimpan di antrean Rekap Sheets.', 'info');
      }
    } else {
      showToast(`Selamat datang, ${loggedInUser.displayName}!`, 'success');
    }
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
            settings={settings}
            onChange={setSettings}
            onSave={handleSaveSettings}
            onClose={() => setSettingsOpen(false)}
          />
        )}
        {toast && <ToastBanner toast={toast} onClose={() => setToast(null)} />}
      </>
    );
  }

  // Main Menu Workspace Shell (Strict 3-Zone Top Bar Contract)
  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col">
      <header className="sticky top-0 z-30 bg-white border-b border-[#DCE5F0]">
        <div className="max-w-[1240px] mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('levels')}
            className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            BESAMAG
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {[
              { id: 'levels' as const, label: 'Level' },
              { id: 'leaderboard' as const, label: 'Peringkat' },
              { id: 'profile' as const, label: 'Profil' },
              { id: 'sheets' as const, label: 'Rekap Sheets' },
            ].map((item) => (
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

          {/* Zone 3: 1 Primary Action */}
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
          {[
            { id: 'levels' as const, label: 'Level' },
            { id: 'leaderboard' as const, label: 'Peringkat' },
            { id: 'profile' as const, label: 'Profil' },
            { id: 'sheets' as const, label: 'Sheets' },
          ].map((item) => (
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
        {activeTab === 'levels' && (
          <LevelSelectView
            levels={levels}
            user={user}
            onPlayLevel={handlePlayLevel}
            onOpenMaterial={setPreviewMaterialLevel}
            selectedRoomMode={selectedRoomMode}
            customRoomCode={customRoomCode}
            onRoomModeChange={setSelectedRoomMode}
            onCustomRoomChange={setCustomRoomCode}
          />
        )}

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

        {activeTab === 'sheets' && (
          <GoogleSheetsPanel
            sheetMeta={sheetMeta}
            onSheetMetaChange={setSheetMeta}
            onNotify={showToast}
          />
        )}
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white py-5 px-4 md:px-8">
        <div className="max-w-[1240px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>BESAMAG · Media Pembelajaran Informatika MTsN 1 Pasuruan</span>
          <span>5 Modul Informatika · Rekap Google Sheets Otomatis</span>
        </div>
      </footer>

      {/* Study Material Preview Modal from Menu */}
      {previewMaterialLevel && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/65 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE5F0] rounded-2xl max-w-2xl w-full p-6 md:p-8 space-y-5 max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#64748B] inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#0284C7]" />
                  Level {previewMaterialLevel.id} · {previewMaterialLevel.gradeTag}
                </p>
                <h3 className="font-display text-2xl font-bold text-[#0F172A] mt-1">
                  {previewMaterialLevel.subtitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewMaterialLevel(null)}
                className="w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-5">
              {previewMaterialLevel.materials.map((sec, idx) => (
                <div key={idx} className="space-y-2 border-t border-[#E2E8F0] pt-4 first:border-t-0 first:pt-0">
                  <h4 className="font-display text-base font-bold text-[#0F172A]">{sec.title}</h4>
                  <p className="text-sm text-[#475569] leading-relaxed">{sec.summary}</p>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#334155]">
                    {sec.keyPoints.map((pt, j) => (
                      <li key={j}>{pt}</li>
                    ))}
                  </ul>
                  {sec.example && (
                    <p className="text-xs text-[#0369A1] bg-[#F0F9FF] rounded-lg px-3 py-2 mt-2">
                      <strong>Contoh:</strong> {sec.example}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setPreviewMaterialLevel(null)}
                className="h-10 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onSave={handleSaveSettings}
          onClose={() => setSettingsOpen(false)}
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
