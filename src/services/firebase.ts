import { initializeApp, getApps, deleteApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import {
  Auth,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { FirebaseConfigData } from '../types/models';

const RUNTIME_CONFIG_KEY = 'meet_manager_firebase_runtime_config_v1';

export function getEnvFirebaseConfig(): FirebaseConfigData | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (!apiKey || !projectId) return null;

  return {
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
  };
}

export function getRuntimeFirebaseConfig(): FirebaseConfigData | null {
  try {
    const raw = localStorage.getItem(RUNTIME_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseConfigData>;
    if (!parsed.apiKey || !parsed.projectId) return null;
    return {
      apiKey: parsed.apiKey.trim(),
      authDomain: parsed.authDomain?.trim() || '',
      projectId: parsed.projectId.trim(),
      storageBucket: parsed.storageBucket?.trim() || '',
      messagingSenderId: parsed.messagingSenderId?.trim() || '',
      appId: parsed.appId?.trim() || '',
    };
  } catch {
    return null;
  }
}

export function saveRuntimeFirebaseConfig(config: FirebaseConfigData | null) {
  if (!config) {
    localStorage.removeItem(RUNTIME_CONFIG_KEY);
  } else {
    localStorage.setItem(RUNTIME_CONFIG_KEY, JSON.stringify(config));
  }
}

export function getActiveFirebaseConfig(): {
  config: FirebaseConfigData | null;
  source: 'env' | 'runtime' | 'none';
} {
  const envConfig = getEnvFirebaseConfig();
  if (envConfig) return { config: envConfig, source: 'env' };
  const runtimeConfig = getRuntimeFirebaseConfig();
  if (runtimeConfig) return { config: runtimeConfig, source: 'runtime' };
  return { config: null, source: 'none' };
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedAuth: Auth | null = null;

export async function initFirebaseDb(): Promise<{
  db: Firestore | null;
  auth: Auth | null;
  projectId: string | null;
  source: 'env' | 'runtime' | 'none';
  error?: string;
}> {
  const { config, source } = getActiveFirebaseConfig();
  if (!config) {
    return { db: null, auth: null, projectId: null, source: 'none' };
  }

  try {
    if (cachedDb && cachedApp && cachedAuth) {
      return { db: cachedDb, auth: cachedAuth, projectId: config.projectId, source };
    }
    const existing = getApps();
    if (existing.length > 0) {
      await Promise.all(existing.map((app) => deleteApp(app)));
    }
    cachedApp = initializeApp(config);
    cachedDb = getFirestore(cachedApp);
    cachedAuth = getAuth(cachedApp);
    return { db: cachedDb, auth: cachedAuth, projectId: config.projectId, source };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Firebase 初始化失敗';
    return { db: null, auth: null, projectId: null, source: 'none', error: message };
  }
}

export async function resetFirebaseInstance() {
  const existing = getApps();
  await Promise.all(existing.map((app) => deleteApp(app)));
  cachedApp = null;
  cachedDb = null;
  cachedAuth = null;
}

/**
 * 強制使用 Google 帳號彈窗登入（每次皆顯示帳號選擇清單，便於多人共用或切換帳號）
 */
export async function signInWithGoogle(auth: Auth): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutGoogle(auth: Auth): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthState(
  auth: Auth,
  callback: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}
