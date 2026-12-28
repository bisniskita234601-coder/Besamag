import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  RefreshCw,
  Send,
  Star,
  X,
} from 'lucide-react';
import { PlayerProfile, TaskAssignment, TaskSubmission } from '../../shared/types';
import { learningApi } from '../lib/learningApi';
import { getAuthMode } from '../lib/api';
import { audioEngine } from '../game/AudioEngine';

interface TasksViewProps {
  user: PlayerProfile;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export function TasksView({ user, onNotify }: TasksViewProps) {
  const [tasks, setTasks] = useState<TaskAssignment[]>([]);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTask, setActiveTask] = useState<TaskAssignment | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [tList, sList] = await Promise.all([
        learningApi.getTasks(),
        learningApi.getSubmissions(),
      ]);
      setTasks(tList);
      setSubmissions(sList.filter((s) => s.userId === user.id));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat daftar tugas.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const openTaskModal = (task: TaskAssignment) => {
    const existing = submissions.find((s) => s.taskId === task.id);
    setActiveTask(task);
    setAnswerText(existing?.answerText || '');
    setAttachmentUrl(existing?.attachmentUrl || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTask) return;
    const existing = submissions.find((s) => s.taskId === activeTask.id);
    setSubmitting(true);
    try {
      await learningApi.submitTask(user, activeTask, {
        answerText,
        attachmentUrl,
        existingSubmissionId: existing?.id,
      });
      audioEngine.playCorrect();
      onNotify('Tugas berhasil dikumpulkan! Guru dapat memeriksanya sekarang.', 'success');
      setActiveTask(null);
      await loadData();
    } catch (err) {
      audioEngine.playWrong();
      onNotify(err instanceof Error ? err.message : 'Gagal mengumpulkan tugas.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const visibleTasks = tasks.filter(
    (t) => t.targetKelas === 'Semua Kelas' || t.targetKelas === user.kelas
  );
  const doneCount = visibleTasks.filter((t) =>
    submissions.some((s) => s.taskId === t.id)
  ).length;
  const isLocalMode = getAuthMode() !== 'cloud';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#DCE5F0] rounded-2xl p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#0284C7]">
            Pengumpulan Tugas · {user.kelas} · MTsN 1 Pasuruan
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#0F172A]">
            Tugas Informatika Siswa
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed max-w-2xl">
            Kumpulkan jawaban tertulis maupun tautan karya (Google Drive, Docs, Sheets, Canva, atau YouTube) langsung untuk diperiksa dan dinilai Bapak/Ibu Guru.
          </p>
          {isLocalMode && (
            <p className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-1.5 inline-block mt-1">
              Anda sedang memakai akun lokal. Gunakan <strong>Masuk dengan Google (Online)</strong> agar tugas terkirim langsung ke dashboard guru.
            </p>
          )}
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <p className="text-xs text-[#64748B]">Terkumpul</p>
            <p className="font-display text-2xl font-bold tabular-nums text-[#059669]">
              {doneCount}/{visibleTasks.length}
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="h-10 px-4 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        </div>
      </div>

      {/* Tasks List */}
      {loading ? (
        <div className="bg-white border border-[#DCE5F0] rounded-2xl p-10 text-center text-sm text-[#64748B]">
          Memuat tugas...
        </div>
      ) : visibleTasks.length === 0 ? (
        <div className="bg-white border border-[#DCE5F0] rounded-2xl p-12 text-center space-y-2">
          <ClipboardList className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <p className="text-sm text-[#475569]">
            Belum ada tugas baru untuk kelas {user.kelas} saat ini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleTasks.map((task) => {
            const sub = submissions.find((s) => s.taskId === task.id);
            const graded = sub?.status === 'DINILAI';
            return (
              <article
                key={task.id}
                className="bg-white border border-[#DCE5F0] rounded-2xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0284C7] bg-[#F0F9FF] px-2.5 py-1 rounded-lg">
                      {task.moduleTitle}
                    </span>
                    {graded ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] bg-[#ECFDF5] px-2.5 py-1 rounded-lg">
                        <Star className="w-3.5 h-3.5 fill-[#059669]" />
                        Dinilai: {sub.score}/100
                      </span>
                    ) : sub ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] bg-[#E0F2FE] px-2.5 py-1 rounded-lg">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Terkumpul
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] bg-[#FFFBEB] px-2.5 py-1 rounded-lg">
                        <Clock className="w-3.5 h-3.5" />
                        Belum Dikumpulkan
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#0F172A]">
                    {task.title}
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">{task.description}</p>

                  {task.dueDate && (
                    <p className="text-xs text-[#64748B] inline-flex items-center gap-1.5 pt-1">
                      <Calendar className="w-3.5 h-3.5" />
                      Batas kumpul: <strong className="text-[#334155]">{task.dueDate}</strong> · Target: {task.targetKelas}
                    </p>
                  )}

                  {sub && (
                    <div className="mt-2 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5 text-xs">
                      <p className="text-[#64748B]">
                        Dikumpulkan: <span className="font-mono">{sub.submittedAtWib}</span>
                      </p>
                      <p className="text-[#1E293B] line-clamp-2">{sub.answerText}</p>
                      {sub.attachmentUrl && (
                        <a
                          href={sub.attachmentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0284C7] font-semibold hover:underline"
                        >
                          Lihat Lampiran <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {graded && sub.teacherFeedback && (
                        <p className="pt-1.5 border-t border-[#E2E8F0] text-[#065F46]">
                          <strong>Catatan Guru:</strong> {sub.teacherFeedback}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#F1F5F9]">
                  {graded ? (
                    <button
                      type="button"
                      disabled
                      className="w-full h-10 rounded-xl bg-[#E2E8F0] text-[#475569] text-sm font-semibold cursor-not-allowed"
                    >
                      Sudah Dinilai Guru
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openTaskModal(task)}
                      className="w-full h-10 px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      {sub ? 'Perbarui Jawaban Tugas' : 'Kumpulkan Tugas'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Submission Modal */}
      {activeTask && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/65 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE5F0] rounded-2xl max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#0284C7]">{activeTask.moduleTitle}</p>
                <h3 className="font-display text-xl font-bold text-[#0F172A] mt-0.5">
                  {activeTask.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTask(null)}
                className="w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#475569] leading-relaxed bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0]">
              {activeTask.description}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="sub-answer" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                  Jawaban / Ringkasan Tugas
                </label>
                <textarea
                  id="sub-answer"
                  required
                  rows={5}
                  maxLength={2000}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Tuliskan jawaban lengkapmu di sini..."
                  className="w-full p-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              <div>
                <label htmlFor="sub-url" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                  Tautan Karya / Google Drive (Opsional)
                </label>
                <input
                  id="sub-url"
                  type="url"
                  maxLength={300}
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTask(null)}
                  className="h-10 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 px-5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Mengirim...' : 'Kirim Tugas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
