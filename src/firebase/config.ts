import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

const resolvedFirestoreDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-skibidizombie-a4b7d73d-b7a6-4b19-b7c5-1fadea8054f8';

export const db = getFirestore(app, resolvedFirestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = resolvedFirestoreDatabaseId;
export const FIREBASE_CONSOLE_DATA_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${resolvedFirestoreDatabaseId}/data`;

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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function isOfflineProbeError(error: unknown): boolean {
  const code = ((error as { code?: string })?.code || '').toLowerCase();
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return code === 'unavailable' || msg.includes('the client is offline');
}

async function testConnection() {
  if (typeof window === 'undefined') return;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    await new Promise<void>((resolve) => {
      window.addEventListener('online', () => resolve(), { once: true });
    });
  }

  const probe = async () => {
    await getDocFromServer(doc(db, 'test', 'connection'));
  };

  const retryDelays = [1500, 3000, 5000];
  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      await probe();
      return;
    } catch (error) {
      if (!isOfflineProbeError(error)) {
        // Reaching Firestore (e.g. permission-denied on /test/connection) confirms backend connectivity
        return;
      }
      if (attempt < retryDelays.length) {
        await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
        continue;
      }
      console.error('Verifique a configuração do Firebase: o cliente está offline.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}
