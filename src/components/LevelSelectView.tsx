import { BookOpen, Lock, Play, Star, Users } from 'lucide-react';
import { PlayerProfile } from '../../shared/types';
import { LevelWithQuestions } from '../lib/api';
import { getLevelCardImage } from '../lib/assets';

interface LevelSelectViewProps {
  levels: LevelWithQuestions[];
  user: PlayerProfile;
  onPlayLevel: (level: LevelWithQuestions, roomId: string) => void;
  onOpenMaterial: (level: LevelWithQuestions) => void;
  selectedRoomMode: 'level' | 'lobby';
  customRoomCode: string;
  onRoomModeChange: (mode: 'level' | 'lobby') => void;
  onCustomRoomChange: (code: string) => void;
}

function CustomThemeArtwork({ theme }: { theme: LevelWithQuestions['theme'] }) {
  if (theme === 'algorithm') {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#EEF2FF] via-[#E0E7FF] to-[#C7D2FE] flex items-center justify-center p-6">
        <svg viewBox="0 0 260 150" className="w-full h-full max-w-[240px]" aria-hidden="true">
          <rect x="20" y="18" width="90" height="30" rx="8" fill="#4F46E5" />
          <text x="65" y="38" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700">
            START
          </text>
          <line x1="65" y1="48" x2="65" y2="70" stroke="#4338CA" strokeWidth="3" />
          <polygon points="65,70 112,96 65,122 18,96" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="3" />
          <text x="65" y="100" textAnchor="middle" fill="#312E81" fontSize="11" fontWeight="700">
            IF ?
          </text>
          <line x1="112" y1="96" x2="156" y2="96" stroke="#0284C7" strokeWidth="3" />
          <rect x="156" y="76" width="84" height="40" rx="8" fill="#0284C7" />
          <text x="198" y="100" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">
            LOOP ×3
          </text>
        </svg>
      </div>
    );
  }
  return (
    <div className="w-full h-full bg-gradient-to-br from-[#ECFDF5] via-[#D1FAE5] to-[#A7F3D0] flex items-center justify-center p-6">
      <svg viewBox="0 0 260 150" className="w-full h-full max-w-[240px]" aria-hidden="true">
        <rect x="26" y="90" width="32" height="42" rx="6" fill="#10B981" />
        <rect x="70" y="64" width="32" height="68" rx="6" fill="#059669" />
        <rect x="114" y="42" width="32" height="90" rx="6" fill="#0284C7" />
        <rect x="158" y="72" width="32" height="60" rx="6" fill="#F59E0B" />
        <rect x="202" y="28" width="32" height="104" rx="6" fill="#047857" />
        <line x1="18" y1="132" x2="244" y2="132" stroke="#065F46" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function LevelSelectView({
  levels,
  user,
  onPlayLevel,
  onOpenMaterial,
  selectedRoomMode,
  customRoomCode,
  onRoomModeChange,
  onCustomRoomChange,
}: LevelSelectViewProps) {
  const completedCount = Object.keys(user.completedLevels || {}).length;
  const totalStars = Object.values(user.completedLevels || {}).reduce(
    (sum, r) => sum + (r.stars || 0),
    0
  );

  return (
    <div className="space-y-8">
      {/* Compact Hero Greeting & Player Progress Strip */}
      <div className="bg-white border border-[#DCE5F0] rounded-2xl p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#475569]">
            Halo, {user.displayName} · {user.kelas} · MTsN 1 Pasuruan
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#0F172A] text-balance">
            Pilih Dunia Informatika BESAMAG
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            Gunakan analog untuk bergerak dan sentuh layar untuk melihat kanan, kiri, atas, atau bawah. Selesaikan 4 pos kuis untuk membuka level berikutnya.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-6 shrink-0 border-t lg:border-t-0 lg:border-l border-[#E2E8F0] pt-5 lg:pt-0 lg:pl-8">
          <div>
            <p className="text-xs text-[#64748B]">Total Skor</p>
            <p className="font-display text-2xl font-bold tabular-nums text-[#0F172A] mt-0.5">
              {user.totalScore}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Level Selesai</p>
            <p className="font-display text-2xl font-bold tabular-nums text-[#0284C7] mt-0.5">
              {completedCount}/{levels.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Bintang</p>
            <p className="font-display text-2xl font-bold tabular-nums text-[#D97706] mt-0.5">
              {totalStars}/15
            </p>
          </div>
        </div>
      </div>

      {/* Multiplayer Room Selection Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div className="flex items-center gap-2 text-sm text-[#334155]">
          <Users className="w-4 h-4 text-[#0284C7]" />
          <span className="font-semibold text-[#0F172A]">Mode Ruang Multiplayer:</span>
          <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-xl ml-1">
            <button
              type="button"
              onClick={() => onRoomModeChange('level')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                selectedRoomMode === 'level'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Otomatis per Level
            </button>
            <button
              type="button"
              onClick={() => onRoomModeChange('lobby')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                selectedRoomMode === 'lobby'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Kode Ruang Kelas
            </button>
          </div>
        </div>

        {selectedRoomMode === 'lobby' && (
          <input
            type="text"
            value={customRoomCode}
            onChange={(e) =>
              onCustomRoomChange(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20))
            }
            placeholder="misal: kelas-8a"
            aria-label="Kode ruang multiplayer"
            className="h-10 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-sm font-mono text-[#0F172A] w-full sm:w-52 focus:outline-none focus:border-[#0284C7]"
          />
        )}
      </div>

      {/* Levels Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {levels.map((level) => {
          const isUnlocked = level.id <= Math.max(1, user.unlockedLevel || 1);
          const prog = user.completedLevels?.[level.id];
          const img = getLevelCardImage(level.id);
          const roomId =
            selectedRoomMode === 'lobby' && customRoomCode
              ? `${customRoomCode}-l${level.id}`
              : `level-${level.id}`;

          return (
            <article
              key={level.id}
              className={`bg-white border border-[#DCE5F0] rounded-2xl overflow-hidden flex flex-col transition-shadow ${
                isUnlocked ? 'hover:shadow-md' : 'opacity-78'
              }`}
            >
              <div className="relative aspect-[16/10] bg-[#E2E8F0] overflow-hidden">
                {img ? (
                  <img
                    src={img}
                    alt={`${level.title} — ${level.subtitle}`}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover ${isUnlocked ? '' : 'grayscale-[55%]'}`}
                  />
                ) : (
                  <CustomThemeArtwork theme={level.theme} />
                )}
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <div className="text-xs text-[#64748B]">
                    <span>Level {level.id}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>{level.gradeTag}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>{level.questionCount} soal</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#0F172A]">
                    {level.title}
                  </h3>
                  <p className="text-sm font-medium text-[#334155]">{level.subtitle}</p>
                  <p className="text-xs text-[#64748B] leading-relaxed">{level.topic}</p>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs border-t border-[#F1F5F9] pt-3">
                    {prog ? (
                      <>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#D97706] tabular-nums">
                          {Array.from({ length: 3 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${
                                i < prog.stars
                                  ? 'fill-[#F59E0B] text-[#F59E0B]'
                                  : 'text-[#CBD5E1]'
                              }`}
                            />
                          ))}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[#059669]">
                          Skor terbaik: {prog.bestScore}
                        </span>
                      </>
                    ) : isUnlocked ? (
                      <span className="text-[#475569]">Siap dimainkan</span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[#64748B] font-medium">
                        <Lock className="w-3.5 h-3.5" />
                        Selesaikan Level {level.id - 1} dulu
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={!isUnlocked}
                      onClick={() => onPlayLevel(level, roomId)}
                      className={`flex-1 h-10 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                        isUnlocked
                          ? 'bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer'
                          : 'bg-[#E2E8F0] text-[#64748B] cursor-not-allowed'
                      }`}
                    >
                      <Play className="w-4 h-4" />
                      {prog ? 'Main Lagi' : 'Mulai Level'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenMaterial(level)}
                      className="h-10 px-3.5 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-sm font-semibold text-[#334155] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <BookOpen className="w-4 h-4" />
                      Materi
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
