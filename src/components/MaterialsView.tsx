import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Lightbulb,
  Search,
} from 'lucide-react';
import { PlayerProfile, StudyModule } from '../../shared/types';
import { INFORMATIKA_MODULES } from '../../shared/materials';
import { learningApi } from '../lib/learningApi';
import { audioEngine } from '../game/AudioEngine';

interface MaterialsViewProps {
  user: PlayerProfile;
  onUserUpdate: (user: PlayerProfile) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
  onGoToTasks?: () => void;
}

type GradeFilter = 'Semua' | 'VII' | 'VIII' | 'IX';

export function MaterialsView({
  user,
  onUserUpdate,
  onNotify,
  onGoToTasks,
}: MaterialsViewProps) {
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModule, setSelectedModule] = useState<StudyModule | null>(null);
  const [savingRead, setSavingRead] = useState(false);

  const readModules = useMemo(() => {
    const raw = user.readModules ?? learningApi.getLocalReadModules(user.id);
    return new Set(raw);
  }, [user.readModules, user.id]);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return INFORMATIKA_MODULES.filter((m) => {
      const matchGrade = gradeFilter === 'Semua' || m.gradeTag.includes(gradeFilter);
      const matchSearch =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.subtitle.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q);
      return matchGrade && matchSearch;
    });
  }, [gradeFilter, searchQuery]);

  const completedCount = INFORMATIKA_MODULES.filter((m) => readModules.has(m.id)).length;
  const progressPct = Math.round((completedCount / INFORMATIKA_MODULES.length) * 100);

  const handleToggleRead = async (mod: StudyModule) => {
    const nextRead = !readModules.has(mod.id);
    setSavingRead(true);
    try {
      const nextList = await learningApi.toggleModuleRead(user, mod.id, nextRead);
      onUserUpdate({ ...user, readModules: nextList });
      audioEngine.playCorrect();
      onNotify(
        nextRead
          ? `Modul "${mod.title}" ditandai sudah dibaca!`
          : `Status baca "${mod.title}" dibatalkan.`,
        nextRead ? 'success' : 'info'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memperbarui status baca.', 'error');
    } finally {
      setSavingRead(false);
    }
  };

  if (selectedModule) {
    const isRead = readModules.has(selectedModule.id);
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              setSelectedModule(null);
            }}
            className="h-10 px-4 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Daftar Materi
          </button>

          <button
            type="button"
            disabled={savingRead}
            onClick={() => handleToggleRead(selectedModule)}
            className={`h-10 px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              isRead
                ? 'bg-[#059669] hover:bg-[#047857] text-white'
                : 'bg-[#0F172A] hover:bg-[#1E293B] text-white'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {savingRead
              ? 'Menyimpan...'
              : isRead
              ? 'Sudah Dibaca'
              : 'Tandai Sudah Dibaca'}
          </button>
        </div>

        <article className="bg-white border border-[#DCE5F0] rounded-2xl overflow-hidden">
          <div
            className="p-6 md:p-8 text-white"
            style={{
              background: `linear-gradient(135deg, ${selectedModule.accentHex}, #0F172A)`,
            }}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/90 font-medium mb-2">
              <span className="font-mono font-bold bg-white/20 px-2.5 py-0.5 rounded-md">
                {selectedModule.code}
              </span>
              <span>{selectedModule.gradeTag}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {selectedModule.estimatedMinutes} menit baca
              </span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-bold">
              {selectedModule.title}
            </h1>
            <p className="text-sm md:text-base text-white/90 mt-2 max-w-3xl leading-relaxed">
              {selectedModule.summary}
            </p>
          </div>

          <div className="p-6 md:p-8 space-y-8">
            {selectedModule.sections.map((section, idx) => (
              <section
                key={idx}
                className="space-y-3 border-t border-[#E2E8F0] pt-6 first:border-t-0 first:pt-0"
              >
                <h2 className="font-display text-xl font-bold text-[#0F172A]">
                  {section.title}
                </h2>
                {section.paragraphs.map((para, pIdx) => (
                  <p key={pIdx} className="text-sm md:text-[15px] text-[#334155] leading-relaxed">
                    {para}
                  </p>
                ))}
                <ul className="space-y-2 pl-5 list-disc text-sm text-[#1E293B] leading-relaxed">
                  {section.keyPoints.map((pt, kIdx) => (
                    <li key={kIdx}>{pt}</li>
                  ))}
                </ul>
                {section.example && (
                  <div className="bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl p-4 text-sm text-[#0C4A6E] leading-relaxed">
                    <strong className="font-semibold">Contoh Nyata:</strong> {section.example}
                  </div>
                )}
              </section>
            ))}

            {/* Glosarium */}
            <section className="border-t border-[#E2E8F0] pt-6 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                Glosarium Istilah Penting
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {selectedModule.glossary.map((g, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1"
                  >
                    <p className="font-semibold text-sm text-[#0F172A]">{g.term}</p>
                    <p className="text-xs text-[#475569] leading-relaxed">{g.definition}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Madrasah Tip */}
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-5 flex items-start gap-3">
              <Lightbulb className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#065F46]">
                  Tips Belajar untuk Siswa MTsN 1 Pasuruan
                </p>
                <p className="text-sm text-[#064E3B] leading-relaxed">
                  {selectedModule.madrasahTip}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E2E8F0]">
              <button
                type="button"
                disabled={savingRead}
                onClick={() => handleToggleRead(selectedModule)}
                className={`h-11 px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  isRead
                    ? 'bg-[#059669] hover:bg-[#047857] text-white'
                    : 'bg-[#0284C7] hover:bg-[#0369A1] text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {isRead ? 'Sudah Selesai Dibaca' : 'Saya Sudah Selesai Membaca'}
              </button>

              {onGoToTasks && (
                <button
                  type="button"
                  onClick={onGoToTasks}
                  className="h-11 px-4 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 cursor-pointer"
                >
                  <ClipboardList className="w-4 h-4" />
                  Cek Tugas Informatika
                </button>
              )}
            </div>
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Progress */}
      <div className="bg-white border border-[#DCE5F0] rounded-2xl p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#0284C7]">
            Kurikulum Merdeka · Informatika MTsN 1 Pasuruan
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#0F172A]">
            Perpustakaan Materi Informatika
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            Baca modul lengkap di bawah ini secara terpisah dari permainan. Tandai setiap modul yang selesai dibaca agar tercatat otomatis pada rekap Bapak/Ibu Guru.
          </p>
        </div>

        <div className="w-full lg:w-72 space-y-2 shrink-0 border-t lg:border-t-0 lg:border-l border-[#E2E8F0] pt-4 lg:pt-0 lg:pl-6">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#475569]">Progres Membaca</span>
            <span className="text-[#059669] tabular-nums">
              {completedCount}/{INFORMATIKA_MODULES.length} Modul ({progressPct}%)
            </span>
          </div>
          <div className="w-full h-3 bg-[#E2E8F0] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#059669] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-xl w-fit overflow-x-auto">
          {(['Semua', 'VII', 'VIII', 'IX'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGradeFilter(g)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                gradeFilter === g
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {g === 'Semua' ? 'Semua Kelas' : `Kelas ${g}`}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari materi (misal: biner, LAN, IF)..."
            className="w-full h-10 pl-10 pr-3.5 rounded-xl border border-[#CBD5E1] bg-white text-sm focus:outline-none focus:border-[#0284C7]"
          />
        </div>
      </div>

      {/* Modules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredModules.map((mod) => {
          const isRead = readModules.has(mod.id);
          return (
            <article
              key={mod.id}
              className="bg-white border border-[#DCE5F0] rounded-2xl p-6 flex flex-col justify-between gap-5 hover:shadow-md transition-shadow"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-10 h-10 rounded-xl text-white font-mono text-xs font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: mod.accentHex }}
                    >
                      {mod.code}
                    </span>
                    <div>
                      <p className="text-xs text-[#64748B]">
                        {mod.gradeTag} · {mod.sections.length} subbab · {mod.estimatedMinutes} mnt
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#0F172A]">
                        {mod.title}
                      </h3>
                    </div>
                  </div>
                  {isRead && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] bg-[#ECFDF5] px-2.5 py-1 rounded-lg shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Dibaca
                    </span>
                  )}
                </div>

                <p className="text-xs font-medium text-[#334155]">{mod.subtitle}</p>
                <p className="text-sm text-[#475569] leading-relaxed">{mod.summary}</p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    setSelectedModule(mod);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex-1 h-10 px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  Baca Materi Lengkap
                </button>
                <button
                  type="button"
                  disabled={savingRead}
                  onClick={() => handleToggleRead(mod)}
                  className={`h-10 px-3.5 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    isRead
                      ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
                      : 'border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {isRead ? 'Selesai ✓' : 'Tandai Dibaca'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {filteredModules.length === 0 && (
        <div className="bg-white border border-[#DCE5F0] rounded-2xl p-10 text-center text-sm text-[#64748B]">
          Tidak ada materi yang cocok dengan pencarian Anda.
        </div>
      )}
    </div>
  );
}
