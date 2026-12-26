import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// Konfigurasi Firebase Project: dimas-laily
export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyAeY413q9KzNdyJmW2V19SHBRWmhaZsB8A",
  authDomain: "dimas-laily.firebaseapp.com",
  projectId: "dimas-laily",
  storageBucket: "dimas-laily.firebasestorage.app",
  messagingSenderId: "812331416744",
  appId: "1:812331416744:web:ed5d248ce1d3ddb12bd69d"
};

let db = null;
let useCloud = false;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'weddingplan-dimas-laily';

/**
 * Inisialisasi koneksi Firebase Cloud Real-time
 */
export async function connectFirebase({ onRemoteUpdate, onStatusChange, onInitialEmpty }) {
  try {
    const firebaseConfig = (typeof __firebase_config !== 'undefined' && __firebase_config)
      ? JSON.parse(__firebase_config)
      : DEFAULT_FIREBASE_CONFIG;

    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    db = getFirestore(app);

    if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
      await signInWithCustomToken(auth, __initial_auth_token);
    } else {
      await signInAnonymously(auth);
    }

    useCloud = true;
    onStatusChange?.('Cloud Real-time', 'Terhubung ke Firebase (dimas-laily). Sinkronisasi real-time aktif!', 'online');

    const settingsRef = doc(db, 'artifacts', appId, 'public', 'data', 'wedding_state', 'main');
    onSnapshot(settingsRef, (snap) => {
      if (snap.exists()) {
        onRemoteUpdate?.(snap.data());
      } else {
        onInitialEmpty?.();
      }
    }, (err) => {
      console.warn('Cloud sync error:', err);
      onStatusChange?.('Cek Rules Firebase', 'Pastikan Firestore Database & Anonymous Login sudah diaktifkan di Firebase Console.', 'warning');
    });
  } catch (e) {
    console.warn('Berjalan dalam mode offline/lokal:', e);
    onStatusChange?.('Local / Offline', 'Belum terhubung ke cloud. Data tersimpan aman secara lokal.', 'offline');
  }
}

/**
 * Simpan state terbaru ke Firestore
 */
export async function saveToCloud(appState) {
  if (!useCloud || !db) return;
  try {
    const settingsRef = doc(db, 'artifacts', appId, 'public', 'data', 'wedding_state', 'main');
    await setDoc(settingsRef, {
      weddingDate: appState.weddingDate,
      balance: appState.balance,
      vendors: appState.vendors,
      docs: appState.docs,
      notifications: appState.notifications,
      updatedAt: new Date().toISOString()
    });
  } catch (e) {
    console.warn('Gagal kirim ke cloud, tersimpan offline:', e);
  }
}