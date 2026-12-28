import { useEffect, useState } from 'react';
import { RefreshCw, Star, Trophy, Users } from 'lucide-react';
import { LeaderboardEntry } from '../../shared/types';
import { api } from '../lib/api';
import { resolveAvatarUrl } from '../lib/assets';
import { mpClient } from '../lib/multiplayer';

interface LeaderboardViewProps {
  currentUserId: string;
}

export function LeaderboardView({ currentUserId }: LeaderboardViewProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getLeaderboard();
      setEntries(res.entries);
      setOnlineCount(res.onlineCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat peringkat.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard();
    const unsub = mpClient.subscribe((evt) => {
      if (evt.type === 'leaderboard:updated') {
        loadLeaderboard();
      }
    });
    return unsub;
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">
            Papan Peringkat Siswa
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            Peringkat diperbarui otomatis dari skor terbaik seluruh level Informatika yang diselesaikan.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="inline-flex items-center gap-2 text-sm text-[#334155] tabular-nums">
            <Users className="w-4 h-4 text-[#0284C7]" />
            <span>{onlineCount} pemain daring</span>
          </div>
          <button
            type="button"
            onClick={loadLeaderboard}
            className="h-10 px-4 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#DCE5F0] rounded-2xl overflow-hidden">
        {loading && entries.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#64748B]">Memuat papan peringkat...</div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Trophy className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <p className="text-sm text-[#475569]">
              Belum ada skor tercatat. Jadilah siswa pertama yang menaklukkan Level 1!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-[#475569] text-xs font-semibold border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3.5 px-6 w-20">Peringkat</th>
                  <th className="py-3.5 px-4">Siswa</th>
                  <th className="py-3.5 px-4">Kelas</th>
                  <th className="py-3.5 px-4 text-right">Level Selesai</th>
                  <th className="py-3.5 px-4 text-right">Bintang</th>
                  <th className="py-3.5 px-6 text-right">Total Skor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {entries.map((entry) => {
                  const isMe = entry.id === currentUserId;
                  return (
                    <tr
                      key={entry.id}
                      className={isMe ? 'bg-[#F0F9FF]' : 'hover:bg-[#F8FAFC]'}
                    >
                      <td className="py-3.5 px-6 font-display font-bold text-base tabular-nums text-[#0F172A]">
                        #{entry.rank}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveAvatarUrl(entry.avatarId, entry.customAvatarUrl)}
                            alt={entry.displayName}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-xl object-cover border border-[#DCE5F0] shrink-0 bg-[#F1F5F9]"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#0F172A] truncate">
                              {entry.displayName}
                              {isMe && (
                                <span className="ml-2 text-xs font-medium text-[#0284C7]">
                                  (Anda)
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#64748B]">{entry.username}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#334155]">{entry.kelas}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#334155]">
                        {entry.completedCount}/5
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#D97706] font-semibold">
                          <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                          {entry.totalStars}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono tabular-nums font-bold text-[#0F172A] text-base">
                        {entry.totalScore}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
