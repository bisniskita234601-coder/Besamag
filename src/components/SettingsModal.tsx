import React, { useState } from 'react';
import { Volume2, VolumeX, Gauge, X, KeyRound, ExternalLink, RotateCcw } from 'lucide-react';
import { PlayerProfile, PlayerSettings } from '../../shared/types';
import { api, getAuthMode } from '../lib/api';
import { audioEngine } from '../game/AudioEngine';

interface SettingsModalProps {
  user?: PlayerProfile | null;
  settings: PlayerSettings;
  onChange: (next: PlayerSettings) => void;
  onSave: (next: PlayerSettings) => Promise<void>;
  onClose: () => void;
  onNotify?: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export function SettingsModal({
  user,
  settings,
  onChange,
  onSave,
  onClose,
  onNotify,
}: SettingsModalProps) {
  const [saving, setSaving] = useState(false);
  const authMode = getAuthMode();

  // Password change / reset state
  const [secTab, setSecTab] = useState<'change' | 'reset'>('change');
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [secBusy, setSecBusy] = useState(false);
  const [secMsg, setSecMsg] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const updateField = <K extends keyof PlayerSettings>(key: K, value: PlayerSettings[K]) => {
    const next = { ...settings, [key]: value };
    onChange(next);
    audioEngine.updateSettings(next);
  };

  const handleSaveAndClose = async () => {
    setSaving(true);
    try {
      await onSave(settings);
      audioEngine.playCorrect();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecMsg(null);
    if (newPass.length < 6) {
      setSecMsg({ text: 'Kata sandi baru minimal 6 karakter.', tone: 'error' });
      return;
    }
    if (newPass !== confirmPass) {
      setSecMsg({ text: 'Konfirmasi kata sandi tidak cocok.', tone: 'error' });
      return;
    }
    setSecBusy(true);
    try {
      if (secTab === 'change') {
        await api.changeLocalPassword(oldPass, newPass);
        setSecMsg({ text: 'Kata sandi berhasil diganti!', tone: 'success' });
        onNotify?.('Kata sandi akun berhasil diperbarui.', 'success');
      } else {
        const identifier = user?.nomorInduk || user?.username || '';
        await api.resetLocalPassword(identifier, newPass);
        setSecMsg({ text: 'Kata sandi berhasil direset!', tone: 'success' });
        onNotify?.('Kata sandi akun berhasil direset.', 'success');
      }
      setOldPass('');
      setNewPass('');
      setConfirmPass('');
      audioEngine.playCorrect();
    } catch (err) {
      setSecMsg({
        text: err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.',
        tone: 'error',
      });
      audioEngine.playWrong();
    } finally {
      setSecBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/60 flex items-center justify-center p-4">
      <div className="bg-white border border-[#DCE5F0] rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 md:p-7 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F172A]">
              Pengaturan Akun &amp; Permainan
            </h2>
            <p className="text-sm text-[#475569] mt-0.5">
              Atur audio, kecepatan gerak, serta ganti atau reset kata sandi akun Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#475569] cursor-pointer"
            aria-label="Tutup pengaturan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mute Toggle */}
        <div className="flex items-center justify-between py-3 px-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <div className="flex items-center gap-3">
            {settings.muted ? (
              <VolumeX className="w-5 h-5 text-[#DC2626]" />
            ) : (
              <Volume2 className="w-5 h-5 text-[#0284C7]" />
            )}
            <span className="text-sm font-semibold text-[#0F172A]">
              {settings.muted ? 'Audio Dibisukan' : 'Audio Aktif'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => updateField('muted', !settings.muted)}
            className={`h-9 px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              settings.muted
                ? 'bg-[#DC2626] text-white'
                : 'bg-white border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F1F5F9]'
            }`}
          >
            {settings.muted ? 'Aktifkan Suara' : 'Bisukan Semua'}
          </button>
        </div>

        <div className="space-y-5">
          {/* Master Volume */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="set-master" className="font-semibold text-[#1E293B]">
                Volume Utama
              </label>
              <span className="font-mono tabular-nums text-[#0284C7] font-semibold">
                {settings.masterVolume}%
              </span>
            </div>
            <input
              id="set-master"
              type="range"
              min={0}
              max={100}
              value={settings.masterVolume}
              onChange={(e) => updateField('masterVolume', Number(e.target.value))}
              className="cq-slider w-full"
            />
          </div>

          {/* SFX Volume */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="set-sfx" className="font-semibold text-[#1E293B]">
                Efek Suara (SFX)
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => audioEngine.playShard()}
                  className="text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer"
                >
                  Uji Efek
                </button>
                <span className="font-mono tabular-nums text-[#0284C7] font-semibold">
                  {settings.sfxVolume}%
                </span>
              </div>
            </div>
            <input
              id="set-sfx"
              type="range"
              min={0}
              max={100}
              value={settings.sfxVolume}
              onChange={(e) => updateField('sfxVolume', Number(e.target.value))}
              className="cq-slider w-full"
            />
          </div>

          {/* BGM Volume */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="set-bgm" className="font-semibold text-[#1E293B]">
                Musik Latar
              </label>
              <span className="font-mono tabular-nums text-[#0284C7] font-semibold">
                {settings.bgmVolume}%
              </span>
            </div>
            <input
              id="set-bgm"
              type="range"
              min={0}
              max={100}
              value={settings.bgmVolume}
              onChange={(e) => updateField('bgmVolume', Number(e.target.value))}
              className="cq-slider w-full"
            />
          </div>

          {/* Game Speed */}
          <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="set-speed" className="font-semibold text-[#1E293B] inline-flex items-center gap-2">
                <Gauge className="w-4 h-4 text-[#D97706]" />
                Kecepatan Permainan
              </label>
              <span className="font-mono tabular-nums text-[#D97706] font-semibold">
                {settings.gameSpeed.toFixed(2)}×
              </span>
            </div>
            <input
              id="set-speed"
              type="range"
              min={0.6}
              max={1.5}
              step={0.05}
              value={settings.gameSpeed}
              onChange={(e) => updateField('gameSpeed', Number(e.target.value))}
              className="cq-slider w-full"
            />
            <div className="flex justify-between text-[11px] text-[#64748B]">
              <span>0.6× Santai</span>
              <span>1.0× Normal</span>
              <span>1.5× Cepat</span>
            </div>
          </div>
        </div>

        {/* Security Section: Ganti / Reset Sandi */}
        <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#0F172A] inline-flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0284C7]" />
              Keamanan Akun &amp; Kata Sandi
            </h3>
            {user?.nomorInduk && (
              <span className="font-mono text-[11px] text-[#059669] bg-[#ECFDF5] px-2 py-0.5 rounded-md">
                NIP: {user.nomorInduk}
              </span>
            )}
          </div>

          {authMode === 'cloud' ? (
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 space-y-2.5">
              <p className="text-xs text-[#475569] leading-relaxed">
                Akun ini masuk menggunakan <strong>Google</strong>. Untuk mengganti atau mereset kata sandi, lakukan langsung melalui halaman Keamanan Akun Google Anda.
              </p>
              <a
                href="https://myaccount.google.com/security"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:underline"
              >
                Buka Keamanan Akun Google <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ) : (
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#E2E8F0]/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setSecTab('change');
                    setSecMsg(null);
                  }}
                  className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                    secTab === 'change' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  Ganti Sandi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSecTab('reset');
                    setSecMsg(null);
                  }}
                  className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors inline-flex items-center justify-center gap-1 ${
                    secTab === 'reset' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Sandi
                </button>
              </div>

              <form onSubmit={handlePasswordSubmit} className="space-y-3">
                {secTab === 'change' ? (
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      Kata Sandi Lama
                    </label>
                    <input
                      type="password"
                      required
                      value={oldPass}
                      onChange={(e) => setOldPass(e.target.value)}
                      placeholder="Masukkan sandi saat ini"
                      className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                    />
                  </div>
                ) : (
                  <p className="text-[11px] text-[#64748B] leading-relaxed">
                    Lupa sandi lama? Buat kata sandi baru langsung untuk akun{' '}
                    <strong>{user?.displayName || user?.username}</strong> di perangkat ini.
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      Kata Sandi Baru
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      placeholder="Min. 6 karakter"
                      className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      Konfirmasi Sandi
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPass}
                      onChange={(e) => setConfirmPass(e.target.value)}
                      placeholder="Ulangi sandi baru"
                      className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                    />
                  </div>
                </div>

                {secMsg && (
                  <div
                    role="status"
                    className={`p-2.5 rounded-lg text-xs border ${
                      secMsg.tone === 'success'
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                        : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                    }`}
                  >
                    {secMsg.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={secBusy}
                  className="h-9 px-4 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {secBusy
                    ? 'Memperbarui...'
                    : secTab === 'change'
                    ? 'Simpan Sandi Baru'
                    : 'Reset Kata Sandi Sekarang'}
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAndClose}
            className="h-10 px-5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </div>
    </div>
  );
}

