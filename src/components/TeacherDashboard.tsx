import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  Info,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  PlayerProfile,
  SheetMetadata,
  TaskAssignment,
  TaskSubmission,
} from '../../shared/types';
import { INFORMATIKA_MODULES, STUDENT_KELAS_OPTIONS } from '../../shared/materials';
import { learningApi, StudentReadingReportRow } from '../lib/learningApi';
import { getAuthMode } from '../lib/api';
import { isTeacherAdmin } from '../lib/firebase';
import { LeaderboardView } from './LeaderboardView';
import { GoogleSheetsPanel } from './GoogleSheetsPanel';

interface TeacherDashboardProps {
  teacher: PlayerProfile;
  sheetMeta: SheetMetadata | null;
  onSheetMetaChange: (meta: SheetMetadata | null) => void;
  onOpenSettings: () => void;
  onLogout: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

type TeacherTab = 'reading' | 'tasks' | 'leaderboard' | 'sheets';

export function TeacherDashboard({
  teacher,
  sheetMeta,
  onSheetMetaChange,
  onOpenSettings,
  onLogout,
  onNotify,
}: TeacherDashboardProps) {
  const authMode = getAuthMode();
  const isCloudAdmin = authMode === 'cloud' && isTeacherAdmin();
  const [activeTab, setActiveTab] = useState<TeacherTab>('reading');
  const [students, setStudents] = useState<StudentReadingReportRow[]>([]);
  const [tasks, setTasks] = useState<TaskAssignment[]>([]);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [classFilter, setClassFilter] = useState('Semua Kelas');

  // Create task form state
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskModuleId, setTaskModuleId] = useState(INFORMATIKA_MODULES[0].id);
  const [taskTargetKelas, setTaskTargetKelas] = useState('Semua Kelas');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [savingTask, setSavingTask] = useState(false);

  // Grading modal state
  const [gradingSub, setGradingSub] = useState<TaskSubmission | null>(null);
  const [gradeScore, setGradeScore] = useState('90');
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rep, tList, sList] = await Promise.all([
        learningApi.getStudentReadingReport(),
        learningApi.getTasks(),
        learningApi.getSubmissions(),
      ]);
      setStudents(rep.filter((r) => r.uid !== teacher.id));
      setTasks(tList);
      setSubmissions(sList);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat data rekap guru.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTask(true);
    try {
      await learningApi.createTask({
        title: taskTitle,
        moduleId: taskModuleId,
        targetKelas: taskTargetKelas,
        description: taskDesc,
        dueDate: taskDue,
      });
      onNotify('Tugas baru berhasil dibuat dan langsung tampil di akun siswa!', 'success');
      setTaskTitle('');
      setTaskDesc('');
      setTaskDue('');
      setShowCreateTask(false);
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membuat tugas.', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await learningApi.deleteTask(taskId);
      onNotify('Tugas berhasil dihapus.', 'info');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus tugas.', 'error');
    }
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSub) return;
    setSavingGrade(true);
    try {
      await learningApi.gradeSubmission(gradingSub.id, {
        score: Number(gradeScore),
        teacherFeedback: gradeFeedback,
      });
      onNotify(`Nilai untuk ${gradingSub.displayName} berhasil disimpan.`, 'success');
      setGradingSub(null);
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan nilai.', 'error');
    } finally {
      setSavingGrade(false);
    }
  };

  const filteredStudents =
    classFilter === 'Semua Kelas'
      ? students
      : students.filter((s) => s.kelas === classFilter);

  const pendingSubmissions = submissions.filter((s) => s.status !== 'DINILAI').length;

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col">
      <header className="sticky top-0 z-30 bg-white border-b border-[#DCE5F0]">
        <div className="max-w-[1280px] mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
              BESAMAG
            </span>
            <span className="text-xs font-semibold text-[#059669] bg-[#ECFDF5] px-2.5 py-1 rounded-lg whitespace-nowrap">
              Panel Guru
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {[
              { id: 'reading' as const, label: 'Rekap Baca Materi', icon: BookOpen },
              { id: 'tasks' as const, label: `Tugas Siswa (${pendingSubmissions})`, icon: ClipboardList },
              { id: 'leaderboard' as const, label: 'Skor Game', icon: Trophy },
              { id: 'sheets' as const, label: 'Rekap Sheets', icon: FileSpreadsheet },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer border-b-2 transition-colors ${
                    activeTab === item.id
                      ? 'text-[#059669] border-[#059669] font-semibold'
                      : 'text-[#475569] border-transparent hover:text-[#0F172A]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSettings}
              className="h-9 px-3 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pengaturan</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="h-9 px-3 rounded-lg border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <div className="md:hidden border-t border-[#E2E8F0] px-3 py-1.5 flex items-center gap-1 overflow-x-auto bg-[#F8FAFC]">
          {[
            { id: 'reading' as const, label: 'Baca Materi' },
            { id: 'tasks' as const, label: `Tugas (${pendingSubmissions})` },
            { id: 'leaderboard' as const, label: 'Skor' },
            { id: 'sheets' as const, label: 'Sheets' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 ${
                activeTab === item.id
                  ? 'bg-white text-[#059669] shadow-sm'
                  : 'text-[#475569]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 md:px-8 py-8 space-y-6">
        {/* Compact Overview Banner */}
        <div className="bg-white border border-[#DCE5F0] rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-medium text-[#059669]">
                Dashboard Pengelolaan Guru · MTsN 1 Pasuruan
              </p>
              {teacher.nomorInduk && (
                <span className="font-mono text-[11px] font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-md">
                  NIP: {teacher.nomorInduk}
                </span>
              )}
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">
              Selamat datang, {teacher.displayName}
            </h1>
            <p className="text-sm text-[#475569]">
              Pantau materi yang sudah dibaca siswa, buat dan nilai pengumpulan tugas, serta sinkronkan rekap nilai ke Google Sheets.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-6 shrink-0 border-t lg:border-t-0 lg:border-l border-[#E2E8F0] pt-4 lg:pt-0 lg:pl-6">
            <div>
              <p className="text-xs text-[#64748B]">{isCloudAdmin ? 'Siswa Cloud' : 'Siswa Terdata'}</p>
              <p className="font-display text-2xl font-bold tabular-nums text-[#0F172A]">
                {students.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Tugas Aktif</p>
              <p className="font-display text-2xl font-bold tabular-nums text-[#0284C7]">
                {tasks.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Perlu Dinilai</p>
              <p className="font-display text-2xl font-bold tabular-nums text-[#D97706]">
                {pendingSubmissions}
              </p>
            </div>
          </div>
        </div>

        {/* Helpful Mode Notice Banner for NIP Local or Non-Admin Cloud Teachers */}
        {!isCloudAdmin && (
          <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 flex items-start gap-3 text-xs text-[#92400E] leading-relaxed">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
            <div>
              {authMode === 'local' ? (
                <p>
                  <strong>Mode Guru Lokal (Nomor Induk / NIP):</strong> Anda sedang melihat daftar siswa, progres baca materi, dan pengumpulan tugas yang tersimpan di <strong>perangkat ini</strong>. Untuk memantau pengumpulan tugas online dari semua HP siswa sekaligus, masuk menggunakan akun Google admin utama (<strong>bisniskita234601@gmail.com</strong>).
                </p>
              ) : (
                <p>
                  <strong>Mode Guru Google:</strong> Anda dapat melihat rekap baca materi semua siswa online. Demi keamanan privasi, daftar seluruh pengumpulan tugas lintas-HP siswa dan pembuatan tugas online hanya terbuka untuk akun Google admin utama (<strong>bisniskita234601@gmail.com</strong>).
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 1: READING PROGRESS REPORT */}
        {activeTab === 'reading' && (
          <div className="bg-white border border-[#DCE5F0] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                Rekap Materi yang Sudah Dibaca Siswa
              </h2>
              <div className="flex items-center gap-3">
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs font-semibold bg-white"
                >
                  <option value="Semua Kelas">Semua Kelas</option>
                  {STUDENT_KELAS_OPTIONS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={loadAll}
                  className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Muat Ulang
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              {loading ? (
                <div className="p-10 text-center text-sm text-[#64748B]">Memuat data siswa...</div>
              ) : filteredStudents.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#64748B]">
                  {authMode === 'local'
                    ? 'Belum ada siswa yang masuk/terdaftar di perangkat ini pada filter tersebut.'
                    : 'Belum ada siswa yang masuk dengan Google di filter ini.'}
                </div>
              ) : (
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F8FAFC] text-[#475569] text-xs font-semibold border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3 px-5">Nama Siswa</th>
                      <th className="py-3 px-3">Kelas</th>
                      {INFORMATIKA_MODULES.map((m) => (
                        <th key={m.id} className="py-3 px-2 text-center font-mono" title={m.title}>
                          {m.code}
                        </th>
                      ))}
                      <th className="py-3 px-4 text-right">Progres</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filteredStudents.map((st) => {
                      const readSet = new Set(st.readModules);
                      const pct = Math.round((readSet.size / INFORMATIKA_MODULES.length) * 100);
                      return (
                        <tr key={st.uid} className="hover:bg-[#F8FAFC]">
                          <td className="py-3 px-5">
                            <div className="font-semibold text-[#0F172A]">{st.displayName}</div>
                            <div className="text-xs text-[#64748B]">{st.username}</div>
                          </td>
                          <td className="py-3 px-3 text-xs text-[#334155] whitespace-nowrap">
                            {st.kelas}
                          </td>
                          {INFORMATIKA_MODULES.map((m) => (
                            <td key={m.id} className="py-3 px-2 text-center">
                              {readSet.has(m.id) ? (
                                <CheckCircle2 className="w-4 h-4 text-[#059669] mx-auto" />
                              ) : (
                                <span className="text-[#CBD5E1]">–</span>
                              )}
                            </td>
                          ))}
                          <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-[#059669] tabular-nums whitespace-nowrap">
                            {readSet.size}/{INFORMATIKA_MODULES.length} ({pct}%)
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: TASKS & SUBMISSIONS */}
        {activeTab === 'tasks' && (
          <div className="space-y-6">
            <div className="bg-white border border-[#DCE5F0] rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Daftar Tugas Informatika ({tasks.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCreateTask((v) => !v)}
                  className="h-10 px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Buat Tugas Baru
                </button>
              </div>

              {showCreateTask && (
                <form
                  onSubmit={handleCreateTask}
                  className="border border-[#A7F3D0] bg-[#ECFDF5]/60 rounded-xl p-5 space-y-4"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#065F46] mb-1">
                        Judul Tugas
                      </label>
                      <input
                        type="text"
                        required
                        value={taskTitle}
                        onChange={(e) => setTaskTitle(e.target.value)}
                        placeholder="contoh: Latihan Flowchart Kuis"
                        className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#065F46] mb-1">
                          Modul Terkait
                        </label>
                        <select
                          value={taskModuleId}
                          onChange={(e) => setTaskModuleId(e.target.value)}
                          className="w-full h-10 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                        >
                          {INFORMATIKA_MODULES.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.code} – {m.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#065F46] mb-1">
                          Target Kelas
                        </label>
                        <select
                          value={taskTargetKelas}
                          onChange={(e) => setTaskTargetKelas(e.target.value)}
                          className="w-full h-10 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                        >
                          <option value="Semua Kelas">Semua Kelas</option>
                          {STUDENT_KELAS_OPTIONS.map((k) => (
                            <option key={k} value={k}>
                              {k}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#065F46] mb-1">
                      Instruksi Tugas
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={taskDesc}
                      onChange={(e) => setTaskDesc(e.target.value)}
                      placeholder="Jelaskan apa yang harus dikerjakan dan dikumpulkan siswa..."
                      className="w-full p-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                    />
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#065F46] mb-1">
                        Tenggat Waktu (Opsional)
                      </label>
                      <input
                        type="date"
                        value={taskDue}
                        onChange={(e) => setTaskDue(e.target.value)}
                        className="h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCreateTask(false)}
                        className="h-10 px-4 rounded-lg border border-[#CBD5E1] bg-white text-sm font-semibold cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={savingTask}
                        className="h-10 px-5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold cursor-pointer"
                      >
                        {savingTask ? 'Menyimpan...' : 'Publikasikan Tugas'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {tasks.length === 0 ? (
                <p className="text-sm text-[#64748B] py-4 text-center">
                  Belum ada tugas dibuat. Tekan "Buat Tugas Baru" untuk memberi tugas pertama kepada siswa!
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {tasks.map((t) => {
                    const countSub = submissions.filter((s) => s.taskId === t.id).length;
                    return (
                      <div
                        key={t.id}
                        className="border border-[#E2E8F0] rounded-xl p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display font-bold text-[#0F172A]">{t.title}</h3>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(t.id)}
                              className="p-1.5 text-[#94A3B8] hover:text-[#DC2626] rounded-lg cursor-pointer"
                              aria-label="Hapus tugas"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <p className="text-xs text-[#0284C7] font-medium">
                            {t.moduleTitle} · {t.targetKelas} · {countSub} pengumpulan
                          </p>
                          <p className="text-xs text-[#475569] leading-relaxed">{t.description}</p>
                        </div>
                        {t.dueDate && (
                          <p className="text-[11px] text-[#64748B]">Tenggat: {t.dueDate}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Submissions Table */}
            <div className="bg-white border border-[#DCE5F0] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Pengumpulan Tugas Masuk ({submissions.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                {submissions.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#64748B]">
                    Belum ada tugas yang dikumpulkan siswa.
                  </div>
                ) : (
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F8FAFC] text-[#475569] text-xs font-semibold border-b border-[#E2E8F0]">
                      <tr>
                        <th className="py-3 px-5">Siswa</th>
                        <th className="py-3 px-4">Tugas</th>
                        <th className="py-3 px-4">Jawaban &amp; Lampiran</th>
                        <th className="py-3 px-4 text-center">Nilai</th>
                        <th className="py-3 px-5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {submissions.map((sub) => (
                        <tr key={sub.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-3 px-5">
                            <div className="font-semibold text-[#0F172A]">{sub.displayName}</div>
                            <div className="text-xs text-[#64748B]">
                              {sub.kelas} · {sub.submittedAtWib}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-medium text-[#334155]">{sub.taskTitle}</td>
                          <td className="py-3 px-4 max-w-xs">
                            <p className="text-xs text-[#1E293B] line-clamp-2">{sub.answerText}</p>
                            {sub.attachmentUrl && (
                              <a
                                href={sub.attachmentUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline mt-1"
                              >
                                Buka Lampiran <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center font-mono font-bold">
                            {sub.status === 'DINILAI' ? (
                              <span className="text-[#059669]">{sub.score}</span>
                            ) : (
                              <span className="text-xs font-medium text-[#D97706]">Menunggu</span>
                            )}
                          </td>
                          <td className="py-3 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setGradingSub(sub);
                                setGradeScore(sub.score !== null ? String(sub.score) : '90');
                                setGradeFeedback(sub.teacherFeedback || '');
                              }}
                              className="h-8 px-3 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              {sub.status === 'DINILAI' ? 'Ubah Nilai' : 'Periksa & Nilai'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: GAME SCORES */}
        {activeTab === 'leaderboard' && <LeaderboardView currentUserId={teacher.id} />}

        {/* TAB 4: GOOGLE SHEETS */}
        {activeTab === 'sheets' && (
          <GoogleSheetsPanel
            sheetMeta={sheetMeta}
            onSheetMetaChange={onSheetMetaChange}
            onNotify={onNotify}
          />
        )}
      </main>

      {/* Grading Modal */}
      {gradingSub && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/65 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE5F0] rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#64748B]">
                  {gradingSub.displayName} · {gradingSub.kelas}
                </p>
                <h3 className="font-display text-lg font-bold text-[#0F172A]">
                  {gradingSub.taskTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGradingSub(null)}
                className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 space-y-2 text-sm text-[#1E293B] max-h-48 overflow-y-auto">
              <p className="whitespace-pre-wrap">{gradingSub.answerText}</p>
              {gradingSub.attachmentUrl && (
                <a
                  href={gradingSub.attachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
                >
                  Buka Tautan Karya <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <form onSubmit={handleSaveGrade} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#1E293B] mb-1">
                  Nilai (0–100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={gradeScore}
                  onChange={(e) => setGradeScore(e.target.value)}
                  className="w-32 h-10 px-3 rounded-lg border border-[#CBD5E1] font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#1E293B] mb-1">
                  Catatan / Umpan Balik Guru
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={gradeFeedback}
                  onChange={(e) => setGradeFeedback(e.target.value)}
                  placeholder="Bagus, penjelasan sudah rapi dan lengkap!"
                  className="w-full p-3 rounded-lg border border-[#CBD5E1] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGradingSub(null)}
                  className="h-10 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingGrade}
                  className="h-10 px-5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold cursor-pointer"
                >
                  {savingGrade ? 'Menyimpan...' : 'Simpan Nilai'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
