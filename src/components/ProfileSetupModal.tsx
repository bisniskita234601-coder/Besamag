import React, { useState } from 'react';
import { GraduationCap, ShieldCheck, UserCheck } from 'lucide-react';
import { PlayerProfile, UserRole } from '../../shared/types';
import { STUDENT_KELAS_OPTIONS } from '../../shared/materials';
import { api } from '../lib/api';
import { audioEngine } from '../game/AudioEngine';

interface ProfileSetupModalProps {
  user: PlayerProfile;
  onComplete: (updatedUser: PlayerProfile) => void;
  onLogout: () => void;
}

export function ProfileSetupModal({ user, onComplete, onLogout }: ProfileSetupModalProps) {
  const [role, setRole] = useState<UserRole>(user.role === 'guru' ? 'guru' : 'siswa');
  const [displayName, setDisplayName] = useState(
    user.displayName && user.displayName !== 'Siswa MTsN 1' ? user.displayName : ''
  );
  const [kelas, setKelas] = useState(
    STUDENT_KELAS_OPTIONS.includes(user.kelas as (typeof STUDENT_KELAS_OPTIONS)[number])
      ? user.kelas
      : 'VII A'
  );
  const [nomorInduk, setNomorInduk] = useState(user.nomorInduk || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = displayName.trim();
    if (trimmedName.length < 3) {
      setError('Mohon isi nama lengkap minimal 3 karakter.');
      audioEngine.playWrong();
      return;
    }

    const cleanNip = nomorInduk.replace(/\D/g, '');
    if (role === 'guru' && !/^\d{8,20}$/.test(cleanNip)) {
      setError('Nomor Induk / NIP guru wajib diisi (8–20 digit angka).');
      audioEngine.playWrong();
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.completeGoogleOnboarding({
        role,
        displayName: trimmedName,
        kelas,
        nomorInduk: cleanNip,
      });
      audioEngine.playCorrect();
      onComplete(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan identitas akun.');
      audioEngine.playWrong();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#DCE5F0] rounded-2xl w-full max-w-lg p-6 md:p-8 shadow-xl space-y-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0284C7] bg-[#E0F2FE] px-2.5 py-1 rounded-lg">
            <UserCheck className="w-3.5 h-3.5" />
            Wajib Lengkapi Identitas
          </div>
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">
            Lengkapi Nama Lengkap &amp; Peran
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed">
            Agar akun <strong>Siswa</strong> dan <strong>Guru</strong> MTsN 1 Pasuruan terdata jelas pada rekap materi dan tugas, pilih peran Anda lalu masukkan nama lengkap asli.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Role Picker */}
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-[#1E293B]">
              Masuk Sebagai
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setRole('siswa');
                  setError(null);
                }}
                className={`p-3.5 rounded-xl border-2 text-left transition-colors cursor-pointer flex items-start gap-3 ${
                  role === 'siswa'
                    ? 'border-[#0284C7] bg-[#F0F9FF]'
                    : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                }`}
              >
                <GraduationCap
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    role === 'siswa' ? 'text-[#0284C7]' : 'text-[#64748B]'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Siswa</p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">Baca materi, game &amp; tugas</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRole('guru');
                  setError(null);
                }}
                className={`p-3.5 rounded-xl border-2 text-left transition-colors cursor-pointer flex items-start gap-3 ${
                  role === 'guru'
                    ? 'border-[#059669] bg-[#ECFDF5]'
                    : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                }`}
              >
                <ShieldCheck
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    role === 'guru' ? 'text-[#059669]' : 'text-[#64748B]'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Guru</p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">Rekap baca &amp; cek tugas</p>
                </div>
              </button>
            </div>
          </div>

          {/* Full Name */}
          <div>
            <label htmlFor="onboard-name" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
              {role === 'guru' ? 'Nama Lengkap Guru (beserta gelar jika ada)' : 'Nama Lengkap Siswa'}
            </label>
            <input
              id="onboard-name"
              type="text"
              required
              minLength={3}
              maxLength={40}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={role === 'guru' ? 'contoh: Siti Aminah, S.Pd' : 'contoh: Ahmad Rafi Pratama'}
              className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          {/* Conditional Kelas (Siswa) or NIP (Guru) */}
          {role === 'siswa' ? (
            <div>
              <label htmlFor="onboard-kelas" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                Kelas Siswa
              </label>
              <select
                id="onboard-kelas"
                value={kelas}
                onChange={(e) => setKelas(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              >
                {STUDENT_KELAS_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label htmlFor="onboard-nip" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                Nomor Induk / NIP Guru
              </label>
              <input
                id="onboard-nip"
                type="text"
                inputMode="numeric"
                required
                maxLength={24}
                value={nomorInduk}
                onChange={(e) => setNomorInduk(e.target.value.replace(/\D/g, ''))}
                placeholder="contoh: 198501012010011001"
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] font-mono text-sm focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
              />
              <p className="text-[11px] text-[#64748B] mt-1">
                Masukkan 8–20 digit angka Nomor Induk Pegawai / NUPTK Anda.
              </p>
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

          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              disabled={submitting}
              onClick={onLogout}
              className="w-full sm:w-auto h-11 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
            >
              Ganti Akun
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`w-full sm:w-auto h-11 px-6 rounded-xl text-white text-sm font-semibold cursor-pointer disabled:opacity-60 transition-colors ${
                role === 'guru'
                  ? 'bg-[#059669] hover:bg-[#047857]'
                  : 'bg-[#0284C7] hover:bg-[#0369A1]'
              }`}
            >
              {submitting
                ? 'Menyimpan...'
                : role === 'guru'
                ? 'Simpan & Buka Panel Guru'
                : 'Simpan & Mulai Belajar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
