import React, { useRef, useState } from 'react';
import { Camera, Check, Save, Trash2 } from 'lucide-react';
import {
  CharacterAccessory,
  CharacterCustomization,
  CharacterStyle,
  PlayerProfile,
} from '../../shared/types';
import { GENERATED_ASSETS, resolveAvatarUrl } from '../lib/assets';
import { STUDENT_KELAS_OPTIONS } from '../../shared/materials';
import { api } from '../lib/api';
import { audioEngine } from '../game/AudioEngine';
import { CharacterPreview3D } from './CharacterPreview3D';

interface ProfileViewProps {
  user: PlayerProfile;
  onUserUpdate: (user: PlayerProfile) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

const SKIN_COLORS = ['#FDE2C8', '#F1C29B', '#D99E72', '#B57B50', '#8A5635', '#E2E8F0'];
const OUTFIT_COLORS = ['#0284C7', '#059669', '#4F46E5', '#D97706', '#DC2626', '#0F172A'];
const HAIR_COLORS = ['#1E293B', '#3E2723', '#6D4C41', '#0284C7', '#B45309', '#475569'];
const ACCENT_COLORS = ['#F59E0B', '#38BDF8', '#10B981', '#EC4899', '#6366F1', '#FFFFFF'];

const STYLE_OPTIONS: Array<{ id: CharacterStyle; label: string }> = [
  { id: 'explorer', label: 'Penjelajah' },
  { id: 'coder', label: 'Koder' },
  { id: 'robot', label: 'Bot Mentor' },
];

const ACCESSORY_OPTIONS: Array<{ id: CharacterAccessory; label: string }> = [
  { id: 'none', label: 'Polos' },
  { id: 'glasses', label: 'Kacamata' },
  { id: 'headphones', label: 'Headphone' },
  { id: 'cap', label: 'Topi' },
  { id: 'antenna', label: 'Antena' },
];

export function ProfileView({ user, onUserUpdate, onNotify }: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [kelas, setKelas] = useState(user.kelas);
  const [avatarId, setAvatarId] = useState(user.avatarId);
  const [customAvatarUrl, setCustomAvatarUrl] = useState<string | null>(user.customAvatarUrl);
  const [customization, setCustomization] = useState<CharacterCustomization>({
    ...user.customization,
  });
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Pilih file gambar (JPG, PNG, atau WebP).', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Compress & resize client-side to 256x256 square WebP/JPEG (< 100KB)
        const canvas = document.createElement('canvas');
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d')!;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setCustomAvatarUrl(dataUrl);
        audioEngine.playClick();
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await api.updateProfile({
        displayName,
        kelas,
        avatarId,
        customAvatarUrl,
        customization,
      });
      onUserUpdate(res.user);
      audioEngine.playCorrect();
      onNotify('Profil dan karakter 3D berhasil diperbarui.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan profil.', 'error');
      audioEngine.playWrong();
    } finally {
      setSaving(false);
    }
  };

  const activePhoto = resolveAvatarUrl(avatarId, customAvatarUrl);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Live 3D Character Preview & Profile Photo */}
      <div className="lg:col-span-5 bg-white border border-[#DCE5F0] rounded-2xl p-6 space-y-6">
        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20 rounded-2xl overflow-hidden border border-[#CBD5E1] shrink-0 bg-[#F1F5F9]">
            <img
              src={activePhoto}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-[#0F172A] truncate">
              {displayName || user.displayName}
            </h2>
            <p className="text-sm text-[#475569] tabular-nums">
              {user.username} · {kelas}
            </p>
            <p className="text-xs text-[#64748B] mt-1 tabular-nums">
              Total Skor: {user.totalScore} · Login ke-{user.loginCount}
            </p>
          </div>
        </div>

        <CharacterPreview3D customization={customization} displayName={displayName} />

        {/* Upload / Choose Profile Photo */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0F172A]">Foto Profil</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-3 rounded-lg border border-[#CBD5E1] hover:bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Unggah Foto
              </button>
              {customAvatarUrl && (
                <button
                  type="button"
                  onClick={() => setCustomAvatarUrl(null)}
                  className="h-9 px-2.5 rounded-lg border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                  aria-label="Hapus foto kustom"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            {GENERATED_ASSETS.avatars.map((preset) => {
              const isSelected = !customAvatarUrl && avatarId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setAvatarId(preset.id);
                    setCustomAvatarUrl(null);
                    audioEngine.playClick();
                  }}
                  className={`relative rounded-xl overflow-hidden border p-1.5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#0284C7] bg-[#F0F9FF]'
                      : 'border-[#E2E8F0] hover:border-[#94A3B8]'
                  }`}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    referrerPolicy="no-referrer"
                    className="w-full aspect-square object-cover rounded-lg"
                  />
                  <span className="block text-[11px] font-semibold text-[#0F172A] mt-1.5 truncate">
                    {preset.label}
                  </span>
                  {isSelected && (
                    <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-[#0284C7] text-white flex items-center justify-center">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Identity & 3D Character Customizer */}
      <div className="lg:col-span-7 bg-white border border-[#DCE5F0] rounded-2xl p-6 md:p-8 space-y-6">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">
            Kustomisasi Profil &amp; Karakter 3D
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            Perubahan karakter langsung terlihat oleh teman satu ruang saat bermain multiplayer.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
              Nama Tampilan
            </label>
            <input
              id="prof-name"
              type="text"
              maxLength={40}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0284C7]"
            />
          </div>
          <div>
            <label htmlFor="prof-kelas" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
              Kelas / Rombel (VII A–K)
            </label>
            <select
              id="prof-kelas"
              value={
                STUDENT_KELAS_OPTIONS.includes(kelas as (typeof STUDENT_KELAS_OPTIONS)[number])
                  ? kelas
                  : 'VII A'
              }
              onChange={(e) => setKelas(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-sm focus:outline-none focus:border-[#0284C7]"
            >
              {STUDENT_KELAS_OPTIONS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Character Style */}
        <div className="space-y-2.5">
          <span className="block text-sm font-semibold text-[#1E293B]">Model Karakter 3D</span>
          <div className="flex flex-wrap gap-2">
            {STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setCustomization((prev) => ({ ...prev, style: opt.id }));
                  audioEngine.playClick();
                }}
                className={`h-10 px-4 rounded-xl text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  customization.style === opt.id
                    ? 'bg-[#0284C7] text-white border-[#0284C7]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Accessories */}
        <div className="space-y-2.5">
          <span className="block text-sm font-semibold text-[#1E293B]">Aksesori Kepala</span>
          <div className="flex flex-wrap gap-2">
            {ACCESSORY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setCustomization((prev) => ({ ...prev, accessory: opt.id }));
                  audioEngine.playClick();
                }}
                className={`h-10 px-4 rounded-xl text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  customization.accessory === opt.id
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Color Swatches */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
          {[
            {
              label: 'Warna Kostum',
              key: 'outfitColor' as const,
              palette: OUTFIT_COLORS,
            },
            {
              label: 'Warna Aksen & Emote',
              key: 'accentColor' as const,
              palette: ACCENT_COLORS,
            },
            {
              label: 'Warna Kulit / Casing',
              key: 'skinColor' as const,
              palette: SKIN_COLORS,
            },
            {
              label: 'Warna Rambut',
              key: 'hairColor' as const,
              palette: HAIR_COLORS,
            },
          ].map((group) => (
            <div key={group.key} className="space-y-2.5">
              <span className="block text-sm font-semibold text-[#1E293B]">{group.label}</span>
              <div className="flex flex-wrap items-center gap-2.5">
                {group.palette.map((hex) => {
                  const active = customization[group.key].toUpperCase() === hex.toUpperCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`${group.label} ${hex}`}
                      onClick={() => {
                        setCustomization((prev) => ({ ...prev, [group.key]: hex }));
                        audioEngine.playClick();
                      }}
                      className={`w-9 h-9 rounded-full border-2 transition-transform cursor-pointer ${
                        active ? 'border-[#0F172A] scale-110 ring-2 ring-[#0284C7]/35' : 'border-white shadow-sm'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-[#E2E8F0] flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="h-11 px-6 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Profil & Karakter'}
          </button>
        </div>
      </div>
    </div>
  );
}
