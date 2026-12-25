import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

function isIosStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const mq = window.matchMedia?.('(display-mode: standalone)')?.matches;
  const iosStandalone =
    'standalone' in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return Boolean(mq || iosStandalone);
}

const runtimeGaId =
  typeof window !== 'undefined'
    ? (window as Window & { __SPEND_COURT_GA_ID__?: string }).__SPEND_COURT_GA_ID__ || ''
    : '';
const configMeasurementId =
  'measurementId' in firebaseConfig && typeof firebaseConfig.measurementId === 'string'
    ? firebaseConfig.measurementId
    : '';

export const activeMeasurementId = (runtimeGaId || configMeasurementId).trim();

const effectiveConfig = {
  ...firebaseConfig,
  ...(activeMeasurementId ? { measurementId: activeMeasurementId } : {}),
  authDomain:
    typeof window !== 'undefined' && window.location.hostname === 'spend-court.cloud.run'
      ? 'spend-court.cloud.run'
      : firebaseConfig.authDomain,
};

export const app = initializeApp(effectiveConfig);

const transportOptions = isIosStandalonePwa()
  ? { experimentalForceLongPolling: true }
  : { experimentalAutoDetectLongPolling: true };

// Use IndexedDB persistent multi-tab cache so unchanged docs are served locally (0 reads)
// while real-time listeners only bill actual document deltas. Fallback safely in Private Mode.
let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      ...transportOptions,
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = initializeFirestore(
    app,
    {
      ...transportOptions,
      localCache: memoryLocalCache(),
    },
    firebaseConfig.firestoreDatabaseId
  );
}

export const db = firestoreInstance;
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const u = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid,
      email: u?.email,
      emailVerified: u?.emailVerified,
      isAnonymous: u?.isAnonymous,
      tenantId: u?.tenantId,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getStandaloneUrl(): string {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

export function isEmbeddedPreview(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export interface SignInResult {
  ok: boolean;
  user?: import('firebase/auth').User;
  needsExternalBrowser?: boolean;
  errorMessage?: string;
}

export async function signInWithGoogle(): Promise<SignInResult> {
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return { ok: false };
  }

  try {
    const cred = await signInWithPopup(auth, new GoogleAuthProvider());
    return { ok: true, user: cred.user };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/unauthorized-domain'
    ) {
      return {
        ok: false,
        needsExternalBrowser: true,
        errorMessage:
          code === 'auth/unauthorized-domain'
            ? '登入網域尚未完成同步，請稍候片刻重新整理或在新分頁開啟。'
            : '瀏覽器阻擋或關閉了登入視窗，請點擊下方按鈕在獨立瀏覽器分頁中登入。',
      };
    }
    return {
      ok: false,
      errorMessage: err instanceof Error ? err.message : 'Google 登入失敗，請稍後再試。',
    };
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}
