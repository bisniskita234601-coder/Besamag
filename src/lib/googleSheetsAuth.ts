import {
  browserLocalPersistence,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  User,
} from 'firebase/auth';
import { auth } from './firebase';

const basicGoogleProvider = new GoogleAuthProvider();
basicGoogleProvider.setCustomParameters({ prompt: 'select_account' });

const sheetsGoogleProvider = new GoogleAuthProvider();
sheetsGoogleProvider.addScope('https://www.googleapis.com/auth/spreadsheets');
sheetsGoogleProvider.addScope('https://www.googleapis.com/auth/drive.file');
sheetsGoogleProvider.setCustomParameters({ prompt: 'select_account' });

// Strictly in-memory token cache — never stored in localStorage or sessionStorage
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedGoogleEmail: string | null = null;

function isInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function formatGoogleAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'besamag-omega.vercel.app';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain "${host}" belum didaftarkan di Firebase Auth. Buka Firebase Console → Authentication → Settings → Authorized domains, lalu tambahkan "${host}".`;
    case 'auth/operation-not-allowed':
      return 'Login Google belum diaktifkan di Firebase Console. Buka Authentication → Sign-in method → Google → aktifkan (Enable) lalu Simpan.';
    case 'auth/popup-blocked':
      return 'Jendela pop-up Google diblokir browser. Izinkan pop-up untuk situs ini atau buka lewat Chrome/Safari langsung (bukan browser dalam WhatsApp).';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Login Google dibatalkan sebelum selesai. Silakan tekan tombol Masuk dengan Google lagi.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah saat menghubungi Google. Periksa jaringan lalu coba kembali.';
    case 'auth/account-exists-with-different-credential':
      return 'Email ini sudah terdaftar dengan metode masuk lain. Gunakan akun Google yang sama.';
    case 'auth/web-storage-unsupported':
      return 'Browser memblokir penyimpanan/cookie. Gunakan Google Chrome atau Safari terbaru dan nonaktifkan mode penyamaran ketat.';
    case 'auth/invalid-api-key':
    case 'auth/app-not-authorized':
      return 'Konfigurasi proyek Firebase tidak cocok atau belum diizinkan untuk login Google.';
    default:
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return 'Gagal masuk dengan Google. Pastikan pop-up diizinkan dan domain sudah terdaftar di Firebase.';
  }
}

export const initGoogleWorkspaceAuth = (
  onConnected?: (user: User, token: string | null) => void,
  onDisconnected?: () => void
) => {
  setPersistence(auth, browserLocalPersistence).catch(() => {});
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      cachedGoogleEmail = user.email ?? null;
      onConnected?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      cachedGoogleEmail = null;
      onDisconnected?.();
    }
  });
};

export const consumeGoogleRedirectResult = async (): Promise<User | null> => {
  try {
    const result = await getRedirectResult(auth);
    if (result?.user) {
      cachedGoogleEmail = result.user.email ?? null;
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedAccessToken = credential.accessToken;
      }
      return result.user;
    }
    return null;
  } catch (err) {
    throw new Error(formatGoogleAuthError(err));
  }
};

export const signInWithGoogleAccount = async (): Promise<{
  user: User;
  redirecting?: boolean;
}> => {
  isSigningIn = true;
  try {
    await setPersistence(auth, browserLocalPersistence).catch(() => {});
    const result = await signInWithPopup(auth, basicGoogleProvider);
    cachedGoogleEmail = result.user.email ?? null;
    return { user: result.user };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';

    // On standalone mobile/desktop sites (like Vercel), fallback to redirect when pop-ups are blocked
    if (code === 'auth/popup-blocked' && !isInIframe()) {
      await signInWithRedirect(auth, basicGoogleProvider);
      return { user: auth.currentUser as User, redirecting: true };
    }

    throw new Error(formatGoogleAuthError(err));
  } finally {
    isSigningIn = false;
  }
};

export const signInGoogleForSheets = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  isSigningIn = true;
  try {
    await setPersistence(auth, browserLocalPersistence).catch(() => {});
    const result = await signInWithPopup(auth, sheetsGoogleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Token akses Google tidak diterima. Silakan coba masuk kembali.');
    }
    cachedAccessToken = credential.accessToken;
    cachedGoogleEmail = result.user.email ?? null;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    throw new Error(formatGoogleAuthError(err));
  } finally {
    isSigningIn = false;
  }
};

export const getGoogleAccessToken = (): string | null => cachedAccessToken;
export const getGoogleEmail = (): string | null => cachedGoogleEmail;

export const signOutGoogleWorkspace = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
  cachedGoogleEmail = null;
};

export const clearSheetsTokenOnly = (): void => {
  cachedAccessToken = null;
};
