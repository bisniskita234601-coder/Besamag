import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { auth } from './firebase';

const basicGoogleProvider = new GoogleAuthProvider();

const sheetsGoogleProvider = new GoogleAuthProvider();
sheetsGoogleProvider.addScope('https://www.googleapis.com/auth/spreadsheets');
sheetsGoogleProvider.addScope('https://www.googleapis.com/auth/drive.file');

// Strictly in-memory token cache — never stored in localStorage or sessionStorage
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedGoogleEmail: string | null = null;

export const initGoogleWorkspaceAuth = (
  onConnected?: (user: User, token: string | null) => void,
  onDisconnected?: () => void
) => {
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

export const signInWithGoogleAccount = async (): Promise<{
  user: User;
}> => {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, basicGoogleProvider);
    cachedGoogleEmail = result.user.email ?? null;
    return { user: result.user };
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
    const result = await signInWithPopup(auth, sheetsGoogleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Token akses Google tidak diterima. Silakan coba masuk kembali.');
    }
    cachedAccessToken = credential.accessToken;
    cachedGoogleEmail = result.user.email ?? null;
    return { user: result.user, accessToken: cachedAccessToken };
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
