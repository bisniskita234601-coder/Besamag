import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  Unlink,
  Clock,
} from 'lucide-react';
import { LoginLogRecord, ScoreLogRecord, SheetMetadata, formatWib } from '../../shared/types';
import { api } from '../lib/api';
import {
  getGoogleAccessToken,
  getGoogleEmail,
  signInGoogleForSheets,
  signOutGoogleWorkspace,
} from '../lib/googleSheetsAuth';

interface GoogleSheetsPanelProps {
  sheetMeta: SheetMetadata | null;
  onSheetMetaChange: (meta: SheetMetadata | null) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export function GoogleSheetsPanel({
  sheetMeta,
  onSheetMetaChange,
  onNotify,
}: GoogleSheetsPanelProps) {
  const [loginLogs, setLoginLogs] = useState<LoginLogRecord[]>([]);
  const [scoreLogs, setScoreLogs] = useState<ScoreLogRecord[]>([]);
  const [unsyncedLogins, setUnsyncedLogins] = useState(0);
  const [unsyncedScores, setUnsyncedScores] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<'login' | 'score'>('login');
  const [confirmUnlinkOpen, setConfirmUnlinkOpen] = useState(false);

  const hasToken = Boolean(getGoogleAccessToken());
  const connectedEmail = getGoogleEmail() || sheetMeta?.connectedByEmail || null;

  const refreshLogs = async () => {
    setLoading(true);
    try {
      const data = await api.getLogs();
      setLoginLogs(data.loginLogs);
      setScoreLogs(data.scoreLogs);
      setUnsyncedLogins(data.unsyncedLogins);
      setUnsyncedScores(data.unsyncedScores);
      if (data.sheetMeta !== undefined) onSheetMetaChange(data.sheetMeta);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat riwayat catatan.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnectGoogle = async () => {
    setBusy(true);
    try {
      const { user } = await signInGoogleForSheets();
      const res = await api.initSheet({
        existingSpreadsheetId: sheetMeta?.spreadsheetId,
        connectedByEmail: user.email,
      });
      onSheetMetaChange(res.sheetMeta);
      // Automatically sync pending logs right after connecting
      const syncRes = await api.syncAllToSheet();
      onSheetMetaChange(syncRes.sheetMeta);
      onNotify(
        `Google Sheets terhubung. ${syncRes.syncedLogins} log login dan ${syncRes.syncedScores} skor tersinkron.`,
        'success'
      );
      await refreshLogs();
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Gagal menghubungkan Google Sheets. Pastikan pop-up diizinkan.',
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSyncAll = async () => {
    setBusy(true);
    try {
      if (!getGoogleAccessToken()) {
        const { user } = await signInGoogleForSheets();
        const initRes = await api.initSheet({
          existingSpreadsheetId: sheetMeta?.spreadsheetId,
          connectedByEmail: user.email,
        });
        onSheetMetaChange(initRes.sheetMeta);
      }
      const res = await api.syncAllToSheet();
      onSheetMetaChange(res.sheetMeta);
      onNotify(
        `Sinkronisasi selesai: ${res.syncedLogins} login dan ${res.syncedScores} skor baru dikirim ke spreadsheet.`,
        'success'
      );
      await refreshLogs();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Sinkronisasi gagal.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmUnlink = async () => {
    setBusy(true);
    try {
      await api.unlinkSheet();
      await signOutGoogleWorkspace();
      onSheetMetaChange(null);
      setConfirmUnlinkOpen(false);
      onNotify('Tautan spreadsheet diputus. Data di Google Drive Anda tetap aman.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memutus tautan.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Connection Card */}
      <div className="bg-white border border-[#DCE5F0] rounded-2xl p-6 md:p-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 text-[#0F172A]">
              <FileSpreadsheet className="w-5 h-5 text-[#059669]" />
              <h2 className="font-display text-xl font-bold">
                Rekap Otomatis Google Sheets &amp; Drive
              </h2>
            </div>
            <p className="text-sm text-[#475569] max-w-2xl leading-relaxed">
              Hubungkan akun Google Anda agar website membuat spreadsheet rekap secara otomatis dengan tab <strong>Log Login</strong> (waktu masuk WIB) dan <strong>Rekap Skor</strong> (nilai kuis tiap level).
            </p>
            {sheetMeta && (
              <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#334155]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#059669]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Spreadsheet tertaut
                </span>
                <span aria-hidden="true">·</span>
                <span>{sheetMeta.title}</span>
                {connectedEmail && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{connectedEmail}</span>
                  </>
                )}
                {sheetMeta.lastSyncedAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Terakhir sinkron: {formatWib(sheetMeta.lastSyncedAt)}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!hasToken ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleConnectGoogle}
                className="gsi-material-button"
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
                <span>{busy ? 'Menghubungkan...' : 'Sign in with Google'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleSyncAll}
                className="h-11 px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                Sinkronkan Sekarang ({unsyncedLogins + unsyncedScores})
              </button>
            )}

            {sheetMeta?.spreadsheetUrl && (
              <a
                href={sheetMeta.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 px-4 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                Buka Spreadsheet
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            {sheetMeta && (
              <button
                type="button"
                onClick={() => setConfirmUnlinkOpen(true)}
                className="h-11 px-3.5 rounded-xl border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Unlink className="w-4 h-4" />
                Putus Tautan
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Audit Log Tables */}
      <div className="bg-white border border-[#DCE5F0] rounded-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('login')}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === 'login'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Riwayat Login ({loginLogs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('score')}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === 'score'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Rekap Skor ({scoreLogs.length})
            </button>
          </div>
          <p className="text-xs text-[#64748B] tabular-nums">
            Menunggu sinkron: {unsyncedLogins} login · {unsyncedScores} skor
          </p>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#64748B]">Memuat catatan...</div>
          ) : activeTab === 'login' ? (
            loginLogs.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#64748B]">
                Belum ada catatan login terekam.
              </div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F8FAFC] text-[#475569] text-xs font-semibold border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3 px-6">Waktu Login (WIB)</th>
                    <th className="py-3 px-4">Username</th>
                    <th className="py-3 px-4">Nama Siswa</th>
                    <th className="py-3 px-4">Kelas</th>
                    <th className="py-3 px-6 text-right">Status Sheets</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {loginLogs.map((row) => (
                    <tr key={row.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-6 font-mono text-xs tabular-nums text-[#334155]">
                        {row.loginTimeWib}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0F172A]">{row.username}</td>
                      <td className="py-3 px-4 text-[#334155]">{row.displayName}</td>
                      <td className="py-3 px-4 text-[#475569]">{row.kelas}</td>
                      <td className="py-3 px-6 text-right">
                        {row.sheetSynced ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Tersinkron
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#D97706]">
                            <Clock className="w-3.5 h-3.5" />
                            Antre
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : scoreLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#64748B]">
              Belum ada skor level tersimpan. Selesaikan kuis di salah satu level 3D!
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-[#475569] text-xs font-semibold border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-6">Waktu</th>
                  <th className="py-3 px-4">Siswa</th>
                  <th className="py-3 px-4">Level &amp; Materi</th>
                  <th className="py-3 px-4 text-right">Benar</th>
                  <th className="py-3 px-4 text-right">Skor Level</th>
                  <th className="py-3 px-4">Hasil</th>
                  <th className="py-3 px-6 text-right">Sheets</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {scoreLogs.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-6 font-mono text-xs tabular-nums text-[#334155]">
                      {row.recordedAtWib}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F172A]">{row.displayName}</div>
                      <div className="text-xs text-[#64748B]">{row.kelas}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F172A]">
                        Level {row.levelId}: {row.levelTitle}
                      </div>
                      <div className="text-xs text-[#64748B]">{row.topic}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#334155]">
                      {row.correctCount}/{row.totalQuestions}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0F172A]">
                      {row.levelScore}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#059669]">
                      {row.status === 'LULUS' ? (
                        <span className="text-[#059669]">Lulus</span>
                      ) : (
                        <span className="text-[#D97706]">Mengulang</span>
                      )}
                    </td>
                    <td className="py-3 px-6 text-right">
                      {row.sheetSynced ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Tersinkron
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#D97706]">
                          <Clock className="w-3.5 h-3.5" />
                          Antre
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Explicit Confirmation Dialog before unlinking spreadsheet */}
      {confirmUnlinkOpen && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE5F0] rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#0F172A]">
              Putus Tautan Google Sheets?
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed">
              Aplikasi akan berhenti mengirim log otomatis ke spreadsheet{' '}
              <strong>{sheetMeta?.title}</strong>. File spreadsheet asli di Google Drive Anda tidak akan dihapus.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmUnlinkOpen(false)}
                className="h-10 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmUnlink}
                className="h-10 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold cursor-pointer"
              >
                Ya, Putus Tautan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
