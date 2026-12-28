import { LoginLogRecord, ScoreLogRecord, SheetMetadata } from '../shared/types';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_FILES_BASE = 'https://www.googleapis.com/drive/v3/files';

export const SHEET_TITLE = 'Rekap BESAMAG Informatika MTsN 1 Pasuruan';
export const TAB_LOGIN = 'Log Login';
export const TAB_SCORE = 'Rekap Skor';

export function isValidSpreadsheetId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{15,120}$/.test(id);
}

async function googleFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  return fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
}

async function ensureHeadersAndTabs(spreadsheetId: string, accessToken: string): Promise<string[]> {
  const metaRes = await googleFetch(`${SHEETS_BASE}/${spreadsheetId}?fields=sheets.properties.title`, accessToken);
  if (!metaRes.ok) {
    const errText = await metaRes.text();
    throw new Error(`Sheets metadata error (${metaRes.status}): ${errText.slice(0, 220)}`);
  }
  const meta = (await metaRes.json()) as {
    sheets?: Array<{ properties?: { title?: string } }>;
  };
  const titles = (meta.sheets ?? [])
    .map((s) => s.properties?.title)
    .filter((t): t is string => Boolean(t));

  const addRequests: Array<Record<string, unknown>> = [];
  if (!titles.includes(TAB_LOGIN)) {
    addRequests.push({ addSheet: { properties: { title: TAB_LOGIN } } });
  }
  if (!titles.includes(TAB_SCORE)) {
    addRequests.push({ addSheet: { properties: { title: TAB_SCORE } } });
  }
  if (addRequests.length > 0) {
    const batchRes = await googleFetch(`${SHEETS_BASE}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ requests: addRequests }),
    });
    if (!batchRes.ok) {
      const errText = await batchRes.text();
      throw new Error(`Gagal membuat tab spreadsheet (${batchRes.status}): ${errText.slice(0, 200)}`);
    }
  }

  // Ensure header rows exist on both tabs
  await googleFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(`'${TAB_LOGIN}'!A1:F1`)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [['Waktu Login (WIB)', 'Username', 'Nama Siswa', 'Kelas', 'ISO Timestamp', 'Info Perangkat']],
      }),
    }
  );

  await googleFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(`'${TAB_SCORE}'!A1:K1`)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [
          [
            'Waktu Rekam (WIB)',
            'Username',
            'Nama Siswa',
            'Kelas',
            'Level',
            'Nama Level',
            'Materi Informatika',
            'Benar / Total',
            'Data Keping',
            'Skor Level',
            'Total Skor & Status',
          ],
        ],
      }),
    }
  );

  return [TAB_LOGIN, TAB_SCORE];
}

export async function findOrCreateSpreadsheet(
  accessToken: string,
  existingId?: string | null,
  connectedByEmail?: string | null
): Promise<SheetMetadata> {
  // 1. Validate existing link if present
  if (existingId && isValidSpreadsheetId(existingId)) {
    const checkRes = await googleFetch(
      `${SHEETS_BASE}/${existingId}?fields=spreadsheetId,properties.title,spreadsheetUrl`,
      accessToken
    );
    if (checkRes.ok) {
      const data = (await checkRes.json()) as {
        spreadsheetId: string;
        spreadsheetUrl: string;
        properties?: { title?: string };
      };
      await ensureHeadersAndTabs(data.spreadsheetId, accessToken);
      return {
        spreadsheetId: data.spreadsheetId,
        spreadsheetUrl:
          data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}`,
        title: data.properties?.title || SHEET_TITLE,
        lastSyncedAt: new Date().toISOString(),
        connectedByEmail: connectedByEmail ?? null,
      };
    }
  }

  // 2. Search app-created files via drive.file scope
  const query = encodeURIComponent(
    `name = '${SHEET_TITLE}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`
  );
  const searchRes = await googleFetch(
    `${DRIVE_FILES_BASE}?q=${query}&fields=files(id,name,webViewLink)&pageSize=5`,
    accessToken
  );
  if (searchRes.ok) {
    const found = (await searchRes.json()) as {
      files?: Array<{ id: string; name: string; webViewLink?: string }>;
    };
    const match = found.files?.[0];
    if (match?.id && isValidSpreadsheetId(match.id)) {
      await ensureHeadersAndTabs(match.id, accessToken);
      return {
        spreadsheetId: match.id,
        spreadsheetUrl: match.webViewLink || `https://docs.google.com/spreadsheets/d/${match.id}`,
        title: match.name || SHEET_TITLE,
        lastSyncedAt: new Date().toISOString(),
        connectedByEmail: connectedByEmail ?? null,
      };
    }
  }

  // 3. Create new spreadsheet with styled tabs
  const createRes = await googleFetch(SHEETS_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: SHEET_TITLE, locale: 'id_ID' },
      sheets: [
        {
          properties: {
            title: TAB_LOGIN,
            gridProperties: { frozenRowCount: 1, columnCount: 6, rowCount: 500 },
          },
        },
        {
          properties: {
            title: TAB_SCORE,
            gridProperties: { frozenRowCount: 1, columnCount: 11, rowCount: 500 },
          },
        },
      ],
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Gagal membuat Google Spreadsheet (${createRes.status}): ${errText.slice(0, 260)}`);
  }

  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
  };
  await ensureHeadersAndTabs(created.spreadsheetId, accessToken);

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl:
      created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}`,
    title: created.properties?.title || SHEET_TITLE,
    lastSyncedAt: new Date().toISOString(),
    connectedByEmail: connectedByEmail ?? null,
  };
}

export async function appendLoginRows(
  spreadsheetId: string,
  accessToken: string,
  logs: LoginLogRecord[]
): Promise<void> {
  if (!isValidSpreadsheetId(spreadsheetId) || logs.length === 0) return;
  const rows = logs.map((l) => [
    l.loginTimeWib,
    l.username,
    l.displayName,
    l.kelas,
    l.loginTimeIso,
    l.userAgent.slice(0, 120),
  ]);
  const res = await googleFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(`'${TAB_LOGIN}'!A:F`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values: rows }),
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal menulis Log Login (${res.status}): ${errText.slice(0, 220)}`);
  }
}

export async function appendScoreRows(
  spreadsheetId: string,
  accessToken: string,
  logs: ScoreLogRecord[]
): Promise<void> {
  if (!isValidSpreadsheetId(spreadsheetId) || logs.length === 0) return;
  const rows = logs.map((s) => [
    s.recordedAtWib,
    s.username,
    s.displayName,
    s.kelas,
    `Level ${s.levelId}`,
    s.levelTitle,
    s.topic,
    `${s.correctCount}/${s.totalQuestions}`,
    s.shardsCollected,
    s.levelScore,
    `${s.totalScore} (${s.status})`,
  ]);
  const res = await googleFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(`'${TAB_SCORE}'!A:K`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values: rows }),
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal menulis Rekap Skor (${res.status}): ${errText.slice(0, 220)}`);
  }
}
