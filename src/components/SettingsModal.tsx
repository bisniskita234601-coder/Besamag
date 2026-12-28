import { useState } from 'react';
import { Volume2, VolumeX, Gauge, X } from 'lucide-react';
import { PlayerSettings } from '../../shared/types';
import { audioEngine } from '../game/AudioEngine';

interface SettingsModalProps {
  settings: PlayerSettings;
  onChange: (next: PlayerSettings) => void;
  onSave: (next: PlayerSettings) => Promise<void>;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onSave, onClose }: SettingsModalProps) {
  const [saving, setSaving] = useState(false);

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

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/60 flex items-center justify-center p-4">
      <div className="bg-white border border-[#DCE5F0] rounded-2xl w-full max-w-lg p-6 md:p-7 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F172A]">
              Pengaturan Permainan
            </h2>
            <p className="text-sm text-[#475569] mt-0.5">
              Atur volume suara, efek audio, dan kecepatan gerak sesuai kenyamanan bermain.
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
