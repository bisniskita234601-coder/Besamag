import React, { useState } from 'react';
import { BookOpen, Globe2, Trophy, UserPlus, LogIn, ShieldCheck, KeyRound, Sparkles, X } from 'lucide-react';
import { BRAND_LOGOS, DEVELOPER_NAME, GENERATED_ASSETS } from '../lib/assets';
import { api, setSessionToken } from '../lib/api';
import { LoginLogRecord, PlayerProfile, SheetMetadata } from '../../shared/types';
import { STUDENT_KELAS_OPTIONS } from '../../shared/materials';
import { audioEngine } from '../game/AudioEngine';

interface AuthScreenProps {
  onAuthenticated: (
    user: PlayerProfile,
    loginLog: LoginLogRecord,
    sheetMeta: SheetMetadata | null
  ) => void;
}

const KELAS_OPTIONS = [...STUDENT_KELAS_OPTIONS];

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'teacher'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [kelas, setKelas] = useState('VII A');
  const [teacherName, setTeacherName] = useState('');
  const [teacherNip, setTeacherNip] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Reset password modal state (local accounts & NIP teachers)
  const [showReset, setShowReset] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setError(null);
    setNotice(null);
    setGoogleBusy(true);
    audioEngine.playClick();
    try {
      const res = await api.loginWithGoogle();
      if (!res) {
        return;
      }
      setSessionToken(res.token);
      onAuthenticated(res.user, res.loginLog, res.sheetMeta);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google. Pastikan pop-up diizinkan di browser.'
      );
      audioEngine.playWrong();
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    audioEngine.playClick();

    try {
      if (mode === 'login') {
        const res = await api.login({ username, password });
        setSessionToken(res.token);
        onAuthenticated(res.user, res.loginLog, res.sheetMeta);
      } else if (mode === 'register') {
        const res = await api.register({
          username,
          password,
          displayName: displayName || username,
          kelas,
        });
        setSessionToken(res.token);
        onAuthenticated(res.user, res.loginLog, res.sheetMeta);
      } else {
        const res = await api.loginTeacherWithNip({
          fullName: teacherName,
          nip: teacherNip,
          password,
        });
        setSessionToken(res.token);
        onAuthenticated(res.user, res.loginLog, res.sheetMeta);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke akun.');
      audioEngine.playWrong();
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    if (resetNewPass.length < 6) {
      setResetError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (resetNewPass !== resetConfirmPass) {
      setResetError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setResetBusy(true);
    try {
      const updated = await api.resetLocalPassword(resetIdentifier, resetNewPass);
      audioEngine.playCorrect();
      setShowReset(false);
      setResetNewPass('');
      setResetConfirmPass('');
      setPassword('');
      if (updated.role === 'guru') {
        setMode('teacher');
        setTeacherNip(updated.username.replace(/^nip_/, ''));
      } else {
        setMode('login');
        setUsername(updated.username);
      }
      setNotice(`Kata sandi akun ${updated.displayName} berhasil direset. Silakan masuk dengan sandi baru.`);
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Gagal mereset kata sandi.');
      audioEngine.playWrong();
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-[1140px] grid grid-cols-1 lg:grid-cols-12 items-stretch bg-white border border-[#DCE5F0] rounded-2xl overflow-hidden shadow-sm">
        {/* Left: Sunlit 3D Campus Visual Anchor */}
        <div className="lg:col-span-7 relative min-h-[400px] lg:min-h-[650px] bg-[#0F172A] overflow-hidden flex flex-col justify-between gap-10 p-6 md:p-10">
          <img
            src={GENERATED_ASSETS.heroCampus}
            alt="Kampus 3D BESAMAG MTsN 1 Pasuruan"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0F172A]/65 via-[#0F172A]/45 to-[#0F172A]/92" />

          {/* Top: Transparent PNG Logos (No White Background, Never Overlapping Title) */}
          <div className="relative z-10 flex items-center gap-4">
            <img
              src={BRAND_LOGOS.umsida}
              alt="Logo Universitas Muhammadiyah Sidoarjo"
              className="h-14 w-14 sm:h-16 sm:w-16 md:h-20 md:w-20 object-contain shrink-0 drop-shadow-[0_4px_12px_rgba(0,0,0,0.55)]"
            />
            <div className="w-px h-10 sm:h-12 bg-white/40 shrink-0" />
            <img
              src={BRAND_LOGOS.mtsn}
              alt="Logo MTsN 1 Pasuruan"
              className="h-14 w-14 sm:h-16 sm:w-16 md:h-20 md:w-20 object-contain shrink-0 drop-shadow-[0_4px_12px_rgba(0,0,0,0.55)]"
            />
            <div className="hidden sm:block text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#BAE6FD] font-semibold">
                Kolaborasi Pendidikan
              </p>
              <p className="text-xs md:text-sm font-bold leading-snug">
                UMSIDA × MTsN 1 Pasuruan
              </p>
            </div>
          </div>

          {/* Bottom: Title, Description & Highlights */}
          <div className="relative z-10 text-white">
            <p className="text-xs font-semibold tracking-wide text-[#BAE6FD] mb-2 drop-shadow-xs">
              MTsN 1 Pasuruan · Informatika Kelas VII A–K
            </p>
            <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold leading-tight text-balance drop-shadow-sm">
              BESAMAG
            </h1>
            <p className="mt-3 text-sm md:text-base text-slate-100 max-w-xl leading-relaxed">
              Media belajar dan game edukasi Informatika 3D khusus siswa kelas <strong>VII A hingga VII K</strong> MTsN 1 Pasuruan. Pelajari 8 modul materi lengkap, kumpulkan tugas siswa, dan mainkan semua 5 level permainan secara bebas.
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-4 border-t border-white/20 pt-5 text-xs md:text-sm">
              <div className="flex items-start gap-2">
                <BookOpen className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">8 Modul Materi</p>
                  <p className="text-slate-300 text-[11px] sm:text-xs mt-0.5">Ringkasan &amp; glosarium</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Globe2 className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">5 Level Terbuka</p>
                  <p className="text-slate-300 text-[11px] sm:text-xs mt-0.5">Main tanpa terkunci</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Trophy className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">Panel Guru &amp; Tugas</p>
                  <p className="text-slate-300 text-[11px] sm:text-xs mt-0.5">Login NIP / Google</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Login / Registration / Teacher NIP Form */}
        <div className="lg:col-span-5 p-6 md:p-9 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-[#0F172A]">
              {mode === 'login'
                ? 'Masuk ke Akun Siswa'
                : mode === 'register'
                ? 'Buat Akun Siswa Baru'
                : 'Masuk Guru (Nomor Induk)'}
            </h2>
            <p className="text-sm text-[#475569] mt-1.5">
              {mode === 'login'
                ? 'Masukkan username dan kata sandi untuk melanjutkan belajar.'
                : mode === 'register'
                ? 'Pendaftaran khusus siswa kelas VII A–K MTsN 1 Pasuruan.'
                : 'Guru cukup masuk menggunakan Nama Lengkap & Nomor Induk (NIP) untuk membuka Panel Guru.'}
            </p>
          </div>

          {/* Cloud Google Sign-In (Siswa & Guru) */}
          <div className="mb-5 space-y-2.5">
            <button
              type="button"
              disabled={googleBusy || submitting}
              onClick={handleGoogleLogin}
              className="gsi-material-button w-full justify-center"
            >
              <span className="gsi-material-button-icon">
                <svg viewBox="0 0 48 48" className="w-full h-full block">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              </span>
              <span>{googleBusy ? 'Menghubungkan...' : 'Masuk dengan Google (Online)'}</span>
            </button>
            <p className="text-[11px] text-[#64748B] text-center">
              Siswa &amp; guru bisa masuk Google — setelah masuk wajib isi <strong>nama lengkap</strong> &amp; peran.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <div className="h-px flex-1 bg-[#E2E8F0]" />
              <span className="text-[11px] font-medium text-[#94A3B8]">atau tanpa Google</span>
              <div className="h-px flex-1 bg-[#E2E8F0]" />
            </div>
          </div>

          {/* 3-Mode Segmented Control */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-xl mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setNotice(null);
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setNotice(null);
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              Daftar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('teacher');
                setError(null);
                setNotice(null);
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'teacher'
                  ? 'bg-white text-[#059669] shadow-sm'
                  : 'text-[#475569] hover:text-[#059669]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              Guru (NIP)
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode !== 'teacher' ? (
              <>
                <div>
                  <label htmlFor="auth-username" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                    Username Siswa
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={24}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="contoh: rafi_7a"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
                  />
                </div>

                {mode === 'register' && (
                  <>
                    <div>
                      <label htmlFor="auth-displayname" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                        Nama Lengkap Siswa
                      </label>
                      <input
                        id="auth-displayname"
                        type="text"
                        required
                        minLength={2}
                        maxLength={40}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="contoh: Ahmad Rafi Pratama"
                        className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-kelas" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                        Kelas Siswa
                      </label>
                      <select
                        id="auth-kelas"
                        value={kelas}
                        onChange={(e) => setKelas(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
                      >
                        {KELAS_OPTIONS.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </>
            ) : (
              <>
                <div>
                  <label htmlFor="auth-teacher-name" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                    Nama Lengkap Guru
                  </label>
                  <input
                    id="auth-teacher-name"
                    type="text"
                    required
                    minLength={3}
                    maxLength={40}
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="contoh: Siti Aminah, S.Pd"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                  />
                </div>
                <div>
                  <label htmlFor="auth-teacher-nip" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                    Nomor Induk / NIP Guru
                  </label>
                  <input
                    id="auth-teacher-nip"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={24}
                    value={teacherNip}
                    onChange={(e) => setTeacherNip(e.target.value.replace(/\D/g, ''))}
                    placeholder="contoh: 198501012010011001"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] font-mono text-sm focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                  />
                </div>
              </>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="auth-password" className="block text-sm font-semibold text-[#1E293B]">
                  Kata Sandi
                </label>
                {mode !== 'register' && (
                  <button
                    type="button"
                    onClick={() => {
                      setResetError(null);
                      setResetIdentifier(mode === 'teacher' ? teacherNip : username);
                      setShowReset(true);
                    }}
                    className="text-xs font-semibold text-[#0284C7] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <KeyRound className="w-3 h-3" />
                    Lupa Sandi?
                  </button>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
                minLength={6}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            {notice && (
              <div
                role="status"
                className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-sm"
              >
                {notice}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`w-full h-11 px-4 rounded-xl disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'teacher'
                  ? 'bg-[#059669] hover:bg-[#047857]'
                  : 'bg-[#0284C7] hover:bg-[#0369A1]'
              }`}
            >
              {submitting
                ? 'Memproses...'
                : mode === 'login'
                ? 'Masuk ke Kelas'
                : mode === 'register'
                ? 'Daftar & Mulai Belajar'
                : 'Masuk Panel Guru (NIP)'}
            </button>
          </form>

          <p className="mt-5 text-xs text-[#64748B] leading-relaxed">
            {mode === 'teacher'
              ? 'Masuk NIP tidak memerlukan akun Google dan langsung membuka Panel Guru untuk mengecek pengumpulan tugas di perangkat ini. Untuk rekap online semua HP siswa, gunakan akun Google admin.'
              : 'Pendaftaran akun baru khusus siswa kelas VII A hingga VII K MTsN 1 Pasuruan. Guru dapat masuk lewat tab Guru (NIP) atau tombol Google.'}
          </p>

          {/* Featured Developer Credit Card */}
          <div className="mt-6 relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0C4A6E] p-4 text-center shadow-md border border-[#38BDF8]/30">
            <div className="absolute -top-6 -right-6 w-20 h-20 rounded-full bg-[#38BDF8]/20 blur-xl pointer-events-none" />
            <div className="absolute -bottom-6 -left-6 w-20 h-20 rounded-full bg-[#FBBF24]/20 blur-xl pointer-events-none" />
            <div className="relative z-10 flex flex-col items-center gap-1">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FDE68A]">
                <Sparkles className="w-3.5 h-3.5 text-[#FBBF24]" />
                Pengembang Aplikasi
                <Sparkles className="w-3.5 h-3.5 text-[#FBBF24]" />
              </span>
              <p className="font-display text-sm sm:text-[15px] font-extrabold tracking-wide text-white leading-snug">
                {DEVELOPER_NAME}
              </p>
              <p className="text-[11px] text-[#BAE6FD] font-medium">
                UMSIDA · Untuk Kelas VII A–K MTsN 1 Pasuruan
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Reset Password Modal */}
      {showReset && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/65 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE5F0] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F172A]">
                  Reset Kata Sandi Lokal
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Atur ulang kata sandi untuk akun siswa (username) atau guru (NIP) di perangkat ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReset(false)}
                className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#475569] cursor-pointer"
                aria-label="Tutup reset sandi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  Username Siswa atau Nomor Induk (NIP) Guru
                </label>
                <input
                  type="text"
                  required
                  value={resetIdentifier}
                  onChange={(e) => setResetIdentifier(e.target.value)}
                  placeholder="contoh: rafi_7a atau 198501012010011001"
                  className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  Kata Sandi Baru
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetNewPass}
                  onChange={(e) => setResetNewPass(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  Ulangi Kata Sandi Baru
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetConfirmPass}
                  onChange={(e) => setResetConfirmPass(e.target.value)}
                  placeholder="Ketik ulang kata sandi baru"
                  className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm"
                />
              </div>

              {resetError && (
                <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs">
                  {resetError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReset(false)}
                  className="h-9 px-4 rounded-lg border border-[#CBD5E1] text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={resetBusy}
                  className="h-9 px-4 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer"
                >
                  {resetBusy ? 'Menyimpan...' : 'Simpan Sandi Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

