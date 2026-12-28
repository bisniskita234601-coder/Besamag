import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  PlayerProfile,
  TaskAssignment,
  TaskSubmission,
  formatWib,
} from '../../shared/types';
import { getModuleById, INFORMATIKA_MODULES } from '../../shared/materials';
import {
  auth,
  db,
  handleFirestoreError,
  isTeacherAdmin,
  OperationType,
} from './firebase';
import { getAuthMode } from './api';

const LOCAL_READS_KEY = 'besamag_read_modules_v1';
const LOCAL_TASKS_KEY = 'besamag_tasks_v1';
const LOCAL_SUBMISSIONS_KEY = 'besamag_submissions_v1';
const LOCAL_DB_KEY = 'besamag_local_db_v1';

const VALID_MODULE_IDS = new Set(INFORMATIKA_MODULES.map((m) => m.id));

const STARTER_TASKS: TaskAssignment[] = [
  {
    id: 'task_bk_dekomposisi',
    title: 'Tugas 1: Dekomposisi Kegiatan Madrasah',
    moduleId: 'bk',
    moduleTitle: 'Berpikir Komputasional',
    targetKelas: 'Semua Kelas',
    description:
      'Pilih satu kegiatan di MTsN 1 Pasuruan (misal upacara, kerja bakti, atau lomba kelas), lalu tuliskan langkah dekomposisi, pola yang berulang, dan algoritma urutannya (minimal 4 langkah).',
    dueDate: '2027-01-15',
    createdAtIso: '2026-12-28T00:00:00.000Z',
  },
  {
    id: 'task_ad_rumus',
    title: 'Tugas 2: Rekap Uang Kas dengan Spreadsheet',
    moduleId: 'ad',
    moduleTitle: 'Analisis Data',
    targetKelas: 'Semua Kelas',
    description:
      'Buat tabel catatan pemasukan dan pengeluaran sederhana di Google Sheets menggunakan rumus =SUM dan =AVERAGE. Kirim ringkasan rumus yang kamu pakai dan tempel tautan Google Sheets (jika ada).',
    dueDate: '2027-01-22',
    createdAtIso: '2026-12-28T00:00:00.000Z',
  },
  {
    id: 'task_dsi_etika',
    title: 'Tugas 3: Refleksi Akhlak & Keamanan Digital',
    moduleId: 'dsi',
    moduleTitle: 'Dampak Sosial Informatika',
    targetKelas: 'Semua Kelas',
    description:
      'Tuliskan 3 kebiasaan baik menjaga keamanan akun (password/2FA) dan 3 cara menghindari hoaks atau cyberbullying di grup media sosial kelas.',
    dueDate: '2027-01-29',
    createdAtIso: '2026-12-28T00:00:00.000Z',
  },
];

function randomId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `${prefix}_${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')}`;
}

function safeAttachmentUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (!trimmed.startsWith('https://')) {
    throw new Error('Tautan lampiran harus diawali dengan https:// (misal link Google Drive / Docs / Canva).');
  }
  return trimmed.slice(0, 300);
}

function loadLocalReadMap(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(LOCAL_READS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function saveLocalReadMap(map: Record<string, string[]>) {
  localStorage.setItem(LOCAL_READS_KEY, JSON.stringify(map));
}

function loadLocalTasks(): TaskAssignment[] {
  try {
    const raw = localStorage.getItem(LOCAL_TASKS_KEY);
    if (!raw) return [...STARTER_TASKS];
    const parsed = JSON.parse(raw) as TaskAssignment[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...STARTER_TASKS];
  } catch {
    return [...STARTER_TASKS];
  }
}

function saveLocalTasks(tasks: TaskAssignment[]) {
  localStorage.setItem(LOCAL_TASKS_KEY, JSON.stringify(tasks));
}

function loadLocalSubmissions(): TaskSubmission[] {
  try {
    const raw = localStorage.getItem(LOCAL_SUBMISSIONS_KEY);
    const parsed = raw ? (JSON.parse(raw) as TaskSubmission[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalSubmissions(subs: TaskSubmission[]) {
  localStorage.setItem(LOCAL_SUBMISSIONS_KEY, JSON.stringify(subs));
}

export interface StudentReadingReportRow {
  uid: string;
  username: string;
  displayName: string;
  kelas: string;
  readModules: string[];
  totalScore: number;
  completedLevelsCount: number;
  loginCount: number;
}

export const learningApi = {
  // ---------- Reading Progress ----------
  getLocalReadModules(userId: string): string[] {
    const map = loadLocalReadMap();
    return Array.isArray(map[userId]) ? map[userId].filter((id) => VALID_MODULE_IDS.has(id)) : [];
  },

  async toggleModuleRead(
    user: PlayerProfile,
    moduleId: string,
    markAsRead: boolean
  ): Promise<string[]> {
    if (!VALID_MODULE_IDS.has(moduleId)) {
      throw new Error('Modul materi tidak dikenal.');
    }

    const currentSet = new Set(
      (user.readModules || learningApi.getLocalReadModules(user.id)).filter((id) =>
        VALID_MODULE_IDS.has(id)
      )
    );
    if (markAsRead) {
      currentSet.add(moduleId);
    } else {
      currentSet.delete(moduleId);
    }
    const nextList = Array.from(currentSet).slice(0, 12);

    // Always cache locally for snappy UI
    const localMap = loadLocalReadMap();
    localMap[user.id] = nextList;
    saveLocalReadMap(localMap);

    if (getAuthMode() === 'cloud' && auth.currentUser?.emailVerified) {
      const uid = auth.currentUser.uid;
      const path = `players/${uid}`;
      try {
        await updateDoc(doc(db, 'players', uid), {
          readModules: nextList,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }

    return nextList;
  },

  // ---------- Teacher Reading Report ----------
  async getStudentReadingReport(): Promise<StudentReadingReportRow[]> {
    if (getAuthMode() === 'cloud' && auth.currentUser?.emailVerified) {
      const path = 'players';
      try {
        const q = query(collection(db, path), where('totalScore', '>=', 0), limit(100));
        const snap = await getDocs(q);
        return snap.docs
          .filter((d) => d.data().role !== 'guru')
          .map((d) => {
            const data = d.data();
            return {
              uid: d.id,
              username: String(data.username || 'siswa'),
              displayName: String(data.displayName || 'Siswa'),
              kelas: String(data.kelas || 'VII A'),
              readModules: Array.isArray(data.readModules)
                ? data.readModules.filter((id: unknown): id is string => typeof id === 'string')
                : [],
              totalScore: Number(data.totalScore) || 0,
              completedLevelsCount: Number(data.completedCount) || 0,
              loginCount: Number(data.loginCount) || 0,
            };
          })
          .sort((a, b) => a.kelas.localeCompare(b.kelas) || a.displayName.localeCompare(b.displayName));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }

    // Local mode (e.g., Teacher logged in via Nomor Induk / NIP on this device)
    try {
      const raw = localStorage.getItem(LOCAL_DB_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as { users?: Array<Record<string, unknown>> };
      const users = Array.isArray(parsed.users) ? parsed.users : [];
      const readMap = loadLocalReadMap();
      return users
        .filter((u) => u.role !== 'guru' && !String(u.username || '').startsWith('nip_'))
        .map((u) => {
          const id = String(u.id || '');
          const completed = (u.completedLevels || {}) as Record<string, unknown>;
          return {
            uid: id,
            username: String(u.username || 'siswa'),
            displayName: String(u.displayName || 'Siswa'),
            kelas: String(u.kelas || 'VII A'),
            readModules: Array.isArray(readMap[id]) ? readMap[id] : [],
            totalScore: Number(u.totalScore) || 0,
            completedLevelsCount: Object.keys(completed).length,
            loginCount: Number(u.loginCount) || 0,
          };
        })
        .sort((a, b) => a.kelas.localeCompare(b.kelas) || a.displayName.localeCompare(b.displayName));
    } catch {
      return [];
    }
  },

  // ---------- Assignments (Tasks) ----------
  async getTasks(): Promise<TaskAssignment[]> {
    if (getAuthMode() === 'cloud' && auth.currentUser?.emailVerified) {
      const path = 'tasks';
      try {
        const q = query(collection(db, path), where('moduleId', '!=', ''), limit(50));
        const snap = await getDocs(q);
        return snap.docs
          .map((d) => {
            const r = d.data();
            return {
              id: d.id,
              title: String(r.title || ''),
              moduleId: String(r.moduleId || 'bk'),
              moduleTitle: String(r.moduleTitle || ''),
              targetKelas: String(r.targetKelas || 'Semua Kelas'),
              description: String(r.description || ''),
              dueDate: String(r.dueDate || ''),
              createdAtIso: String(r.createdAtIso || ''),
              createdByEmail: r.createdByEmail ? String(r.createdByEmail) : undefined,
            } satisfies TaskAssignment;
          })
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }

    return loadLocalTasks().sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  },

  async createTask(payload: {
    title: string;
    moduleId: string;
    targetKelas: string;
    description: string;
    dueDate: string;
  }): Promise<TaskAssignment> {
    const cleanTitle = payload.title.trim().slice(0, 100);
    const cleanDesc = payload.description.trim().slice(0, 1000);
    if (cleanTitle.length < 2) throw new Error('Judul tugas minimal 2 karakter.');
    if (cleanDesc.length < 4) throw new Error('Instruksi tugas minimal 4 karakter.');
    const mod = getModuleById(payload.moduleId) || INFORMATIKA_MODULES[0];
    const nowIso = new Date().toISOString();
    const taskId = randomId('task');

    const task: TaskAssignment = {
      id: taskId,
      title: cleanTitle,
      moduleId: mod.id,
      moduleTitle: mod.title.slice(0, 80),
      targetKelas: (payload.targetKelas.trim() || 'Semua Kelas').slice(0, 30),
      description: cleanDesc,
      dueDate: payload.dueDate.trim().slice(0, 30),
      createdAtIso: nowIso,
      createdByEmail: auth.currentUser?.email || 'guru-nip-lokal',
    };

    if (getAuthMode() === 'cloud' && isTeacherAdmin()) {
      const path = `tasks/${taskId}`;
      try {
        await setDoc(doc(db, 'tasks', taskId), {
          title: task.title,
          moduleId: task.moduleId,
          moduleTitle: task.moduleTitle,
          targetKelas: task.targetKelas,
          description: task.description,
          dueDate: task.dueDate,
          createdAtIso: task.createdAtIso,
          createdByEmail: task.createdByEmail,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
      return task;
    }

    if (getAuthMode() === 'cloud' && !isTeacherAdmin()) {
      throw new Error(
        'Untuk membuat tugas online bagi semua siswa, masuk dengan akun Google admin utama (bisniskita234601@gmail.com).'
      );
    }

    const tasks = loadLocalTasks();
    tasks.unshift(task);
    saveLocalTasks(tasks);
    return task;
  },

  async deleteTask(taskId: string): Promise<void> {
    if (getAuthMode() === 'cloud' && isTeacherAdmin()) {
      const path = `tasks/${taskId}`;
      try {
        await deleteDoc(doc(db, 'tasks', taskId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
      return;
    }

    if (getAuthMode() === 'cloud' && !isTeacherAdmin()) {
      throw new Error('Hanya akun Google admin utama yang dapat menghapus tugas online.');
    }

    const tasks = loadLocalTasks().filter((t) => t.id !== taskId);
    saveLocalTasks(tasks);
  },

  // ---------- Student Task Submissions ----------
  async getSubmissions(): Promise<TaskSubmission[]> {
    if (getAuthMode() === 'cloud' && auth.currentUser?.emailVerified) {
      const uid = auth.currentUser.uid;
      const admin = isTeacherAdmin();
      const path = 'submissions';
      try {
        const q = admin
          ? query(collection(db, path), limit(150))
          : query(collection(db, path), where('uid', '==', uid), limit(50));
        const snap = await getDocs(q);
        return snap.docs
          .map((d) => {
            const r = d.data();
            return {
              id: d.id,
              taskId: String(r.taskId || ''),
              taskTitle: String(r.taskTitle || ''),
              userId: String(r.uid || ''),
              username: String(r.username || ''),
              displayName: String(r.displayName || ''),
              kelas: String(r.kelas || ''),
              answerText: String(r.answerText || ''),
              attachmentUrl: String(r.attachmentUrl || ''),
              status: r.status === 'DINILAI' ? ('DINILAI' as const) : ('TERKUMPUL' as const),
              score: typeof r.score === 'number' ? r.score : null,
              teacherFeedback: String(r.teacherFeedback || ''),
              submittedAtIso: String(r.submittedAtIso || ''),
              submittedAtWib: String(r.submittedAtWib || ''),
              gradedAtIso: r.gradedAtIso ? String(r.gradedAtIso) : null,
            } satisfies TaskSubmission;
          })
          .sort((a, b) => b.submittedAtIso.localeCompare(a.submittedAtIso));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }

    return loadLocalSubmissions().sort((a, b) => b.submittedAtIso.localeCompare(a.submittedAtIso));
  },

  async submitTask(
    user: PlayerProfile,
    task: TaskAssignment,
    payload: { answerText: string; attachmentUrl: string; existingSubmissionId?: string }
  ): Promise<TaskSubmission> {
    const cleanAnswer = payload.answerText.trim().slice(0, 2000);
    if (!cleanAnswer) throw new Error('Tuliskan jawaban atau ringkasan tugas terlebih dahulu.');
    const cleanUrl = safeAttachmentUrl(payload.attachmentUrl);
    const nowIso = new Date().toISOString();
    const nowWib = formatWib(nowIso);

    if (getAuthMode() === 'cloud' && auth.currentUser?.emailVerified) {
      const uid = auth.currentUser.uid;
      if (payload.existingSubmissionId) {
        const subRef = doc(db, 'submissions', payload.existingSubmissionId);
        const path = `submissions/${payload.existingSubmissionId}`;
        try {
          await updateDoc(subRef, {
            answerText: cleanAnswer,
            attachmentUrl: cleanUrl,
            submittedAtIso: nowIso,
            submittedAtWib: nowWib,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
        return {
          id: payload.existingSubmissionId,
          taskId: task.id,
          taskTitle: task.title,
          userId: uid,
          username: user.username,
          displayName: user.displayName,
          kelas: user.kelas,
          answerText: cleanAnswer,
          attachmentUrl: cleanUrl,
          status: 'TERKUMPUL',
          score: null,
          teacherFeedback: '',
          submittedAtIso: nowIso,
          submittedAtWib: nowWib,
          gradedAtIso: null,
        };
      }

      const subId = randomId('sub');
      const path = `submissions/${subId}`;
      try {
        await setDoc(doc(db, 'submissions', subId), {
          taskId: task.id,
          taskTitle: task.title.slice(0, 100),
          uid,
          username: user.username.slice(0, 32),
          displayName: user.displayName.slice(0, 40),
          kelas: user.kelas.slice(0, 30),
          answerText: cleanAnswer,
          attachmentUrl: cleanUrl,
          status: 'TERKUMPUL',
          score: null,
          teacherFeedback: '',
          submittedAtIso: nowIso,
          submittedAtWib: nowWib,
          gradedAtIso: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }

      return {
        id: subId,
        taskId: task.id,
        taskTitle: task.title,
        userId: uid,
        username: user.username,
        displayName: user.displayName,
        kelas: user.kelas,
        answerText: cleanAnswer,
        attachmentUrl: cleanUrl,
        status: 'TERKUMPUL',
        score: null,
        teacherFeedback: '',
        submittedAtIso: nowIso,
        submittedAtWib: nowWib,
        gradedAtIso: null,
      };
    }

    // Local mode
    const subs = loadLocalSubmissions();
    const existingIdx = subs.findIndex((s) => s.taskId === task.id && s.userId === user.id);
    const saved: TaskSubmission = {
      id: existingIdx >= 0 ? subs[existingIdx].id : randomId('sub'),
      taskId: task.id,
      taskTitle: task.title,
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      kelas: user.kelas,
      answerText: cleanAnswer,
      attachmentUrl: cleanUrl,
      status: 'TERKUMPUL',
      score: null,
      teacherFeedback: '',
      submittedAtIso: nowIso,
      submittedAtWib: nowWib,
      gradedAtIso: null,
    };
    if (existingIdx >= 0) {
      subs[existingIdx] = saved;
    } else {
      subs.unshift(saved);
    }
    saveLocalSubmissions(subs);
    return saved;
  },

  async gradeSubmission(
    submissionId: string,
    payload: { score: number; teacherFeedback: string }
  ): Promise<void> {
    const cleanScore = Math.min(100, Math.max(0, Math.round(Number(payload.score) || 0)));
    const cleanFeedback = payload.teacherFeedback.trim().slice(0, 500);
    const nowIso = new Date().toISOString();

    if (getAuthMode() === 'cloud' && isTeacherAdmin()) {
      const path = `submissions/${submissionId}`;
      try {
        await updateDoc(doc(db, 'submissions', submissionId), {
          status: 'DINILAI',
          score: cleanScore,
          teacherFeedback: cleanFeedback,
          gradedAtIso: nowIso,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
      return;
    }

    if (getAuthMode() === 'cloud' && !isTeacherAdmin()) {
      throw new Error('Untuk menilai tugas online semua siswa, masuk dengan akun Google admin utama.');
    }

    const subs = loadLocalSubmissions();
    const target = subs.find((s) => s.id === submissionId);
    if (target) {
      target.status = 'DINILAI';
      target.score = cleanScore;
      target.teacherFeedback = cleanFeedback;
      target.gradedAtIso = nowIso;
      saveLocalSubmissions(subs);
    }
  },

  getStarterTasks(): TaskAssignment[] {
    return [...STARTER_TASKS];
  },

  saveLocalTasksHelper(tasks: TaskAssignment[]) {
    saveLocalTasks(tasks);
  },
};
