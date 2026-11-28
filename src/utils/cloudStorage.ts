import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { AppState } from '../types';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const db = getFirestore(app);

export async function saveUserStateToCloud(uid: string, state: AppState): Promise<void> {
  try {
    const docRef = doc(db, 'users', uid, 'appState', 'data');
    await setDoc(docRef, {
      state,
      updatedAt: new Date().toISOString()
    });
  } catch (err: any) {
    console.warn('Firestore offline or unavailable, saving to local storage:', err?.message || err);
  }
}

export async function loadUserStateFromCloud(uid: string): Promise<AppState | null> {
  try {
    const docRef = doc(db, 'users', uid, 'appState', 'data');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      return (data?.state as AppState) || null;
    }
    return null;
  } catch (err: any) {
    console.warn('Firestore offline or unavailable, using local state:', err?.message || err);
    return null;
  }
}

