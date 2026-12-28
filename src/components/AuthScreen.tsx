import React, { useState } from 'react';
import { BookOpen, Globe2, Trophy, UserPlus, LogIn } from 'lucide-react';
import { GENERATED_ASSETS } from '../lib/assets';
import { api, setSessionToken } from '../lib/api';
import { LoginLogRecord, PlayerProfile, SheetMetadata } from '../../shared/types';
import { audioEngine } from '../game/AudioEngine';

interface AuthScreenProps {
  onAuthenticated: (
    user: PlayerProfile,
    loginLog: LoginLogRecord,
    sheetMeta: SheetMetadata | null
  ) => void;
}

const KELAS_OPTIONS = ['VII A', 'VII B', 'VII C', 'VIII A', 'VIII B', 'VIII C', 'IX A', 'IX B', 'IX C', 'Guru MTsN 1 Pasuruan'];

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [kelas, setKelas] = useState('VII A');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    audioEngine.playClick();

    try {
      if (mode === 'login') {
        const res = await api.login({ username, password });
        setSessionToken(res.token);
        onAuthenticated(res.user, res.loginLog, res.sheetMeta);
      } else {
        const res = await api.register({
          username,
          password,
          displayName: displayName || username,
          kelas,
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

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-[1140px] grid grid-cols-1 lg:grid-cols-12 items-stretch bg-white border border-[#DCE5F0] rounded-2xl overflow-hidden shadow-sm">
        {/* Left: Sunlit 3D Campus Visual Anchor */}
        <div className="lg:col-span-7 relative min-h-[280px] lg:min-h-[600px] bg-[#0F172A] overflow-hidden">
            <img
              src={GENERATED_ASSETS.heroCampus}
              alt="Kampus 3D BESAMAG MTsN 1 Pasuruan"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center lg:h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/88 via-[#0F172A]/30 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 md:p-10 text-white">
              <p className="text-xs font-medium tracking-wide text-[#BAE6FD] mb-2">
                MTsN 1 Pasuruan · Informatika Kelas VII–IX
              </p>
              <h1 className="font-display text-3xl md:text-4xl font-bold leading-tight text-balance">
                BESAMAG
              </h1>
              <p className="mt-3 text-sm md:text-base text-slate-200 max-w-xl leading-relaxed">
                Game edukasi Informatika 3D khusus siswa MTsN 1 Pasuruan. Jelajahi lima pulau materi bersama teman sekelas dengan kontrol analog, taklukkan pos kuis tiap level, dan catat waktu login serta skor otomatis ke Google Sheets.
              </p>

            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-white/15 pt-5 text-xs md:text-sm">
              <div className="flex items-start gap-2.5">
                <BookOpen className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">5 Level Materi</p>
                  <p className="text-slate-300 text-xs mt-0.5">20 soal interaktif</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Globe2 className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">Multiplayer 3D</p>
                  <p className="text-slate-300 text-xs mt-0.5">Ruang &amp; obrolan live</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Trophy className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">Rekap Sheets</p>
                  <p className="text-slate-300 text-xs mt-0.5">Login &amp; skor otomatis</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Login / Registration Form */}
        <div className="lg:col-span-5 p-6 md:p-10 flex flex-col justify-center">
          <div className="mb-7">
            <h2 className="font-display text-2xl font-bold text-[#0F172A]">
              {mode === 'login' ? 'Masuk ke Akun Siswa' : 'Buat Akun Baru'}
            </h2>
            <p className="text-sm text-[#475569] mt-1.5">
              {mode === 'login'
                ? 'Masukkan username dan kata sandi untuk melanjutkan progres level Anda.'
                : 'Daftar gratis untuk menyimpan karakter, skor, dan membuka semua level.'}
            </p>
          </div>

          {/* Mode Toggle Segmented Control */}
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <LogIn className="w-4 h-4" />
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              Daftar Baru
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="auth-username" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                Username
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
                placeholder="contoh: rafi_8a"
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-displayname" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                    Nama Lengkap / Panggilan
                  </label>
                  <input
                    id="auth-displayname"
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="contoh: Rafi Pratama"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
                  />
                </div>
                <div>
                  <label htmlFor="auth-kelas" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                    Kelas / Peran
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

            <div>
              <label htmlFor="auth-password" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                Kata Sandi
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={6}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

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
              className="w-full h-11 px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              {submitting
                ? 'Memproses...'
                : mode === 'login'
                ? 'Masuk ke Permainan'
                : 'Daftar & Mulai Bermain'}
            </button>
          </form>

          <p className="mt-6 text-xs text-[#64748B] leading-relaxed">
            Setiap waktu masuk dan hasil kuis otomatis tercatat. Setelah masuk, guru atau pengelola dapat menghubungkan akun Google di menu Rekap Sheets untuk sinkronisasi langsung ke Google Sheets.
          </p>
        </div>
      </div>
    </div>
  );
}
