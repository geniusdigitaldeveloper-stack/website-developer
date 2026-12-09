// Firebase — Projek: GENIUS DIGITAL (genius-digital-40bc9)
// Aplikasi web: SISTEM PEMARKAHAN AKADEMIK
// Konfigurasi web Firebase memang direka untuk berada di klien; keselamatan
// data dijamin oleh Firestore Security Rules (bahagian berawalan spa_).
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache, connectFirestoreEmulator } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyA6jQBsL6OahJ2FcMBFf38ISoGQiTTYg2s',
  authDomain: 'genius-digital-40bc9.firebaseapp.com',
  databaseURL: 'https://genius-digital-40bc9-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'genius-digital-40bc9',
  storageBucket: 'genius-digital-40bc9.firebasestorage.app',
  messagingSenderId: '508099045190',
  appId: '1:508099045190:web:c1e69b36f8a9f8d71e2747',
  measurementId: 'G-0188MDCCKE'
};

// Mod emulator untuk ujian tempatan (npm run dev:emulator). Guna projek "demo-" supaya
// ujian tidak sekali-kali menyentuh projek sebenar.
export const USING_EMULATOR = import.meta.env.VITE_USE_EMULATOR === '1';

export const app = initializeApp(USING_EMULATOR ? { ...firebaseConfig, projectId: 'demo-spa' } : firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = 'ms';

function makeDb() {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('no-idb');
    // Cache luar talian: data tetap boleh dibaca/diedit tanpa internet & disegerak semula secara automatik
    return initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      ignoreUndefinedProperties: true
    });
  } catch {
    return initializeFirestore(app, { localCache: memoryLocalCache(), ignoreUndefinedProperties: true });
  }
}
export const db = makeDb();

if (USING_EMULATOR) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

// Awalan koleksi aplikasi ini (projek Firebase dikongsi dengan aplikasi lain)
export const COL = {
  settings: 'spa_settings',
  private: 'spa_private',
  teachers: 'spa_teachers',
  classes: 'spa_classes',
  students: 'spa_students'
};
