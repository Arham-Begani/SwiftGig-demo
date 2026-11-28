import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const useEmulators = import.meta.env.VITE_USE_EMULATORS === "true";
if (useEmulators) {
  // "demo-" projects never touch real Firebase resources.
  Object.assign(firebaseConfig, {
    apiKey: "demo-key",
    projectId: import.meta.env.VITE_EMULATOR_PROJECT || "demo-swiftgig",
    authDomain: "localhost",
    storageBucket: `${import.meta.env.VITE_EMULATOR_PROJECT || "demo-swiftgig"}.appspot.com`,
  });
}

export const firebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
// `VITE_EMULATOR_HOST=same-origin`: reach the emulators through this site's own address
// (the dev/preview server proxies them — see vite.config.js). Used to host a demo behind
// a single public URL.
const emulatorHost = import.meta.env.VITE_EMULATOR_HOST || "127.0.0.1";
export const sameOriginEmulators = useEmulators && emulatorHost === "same-origin";
const here = typeof location !== "undefined" ? location : null;

// Data is kept on the phone, so screens open instantly on repeat visits and still work offline.
const localCache = persistentLocalCache({ tabManager: persistentMultipleTabManager() });
export const db = initializeFirestore(
  app,
  sameOriginEmulators ? { localCache, host: here.host, ssl: here.protocol === "https:" } : { localCache }
);

// `VITE_USE_EMULATORS=true npm run dev` talks to `firebase emulators:start` instead of production.
if (sameOriginEmulators) {
  connectAuthEmulator(auth, here.origin, { disableWarnings: true });
} else if (useEmulators) {
  connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, emulatorHost, 8080);
}

/**
 * Storage is only needed when someone uploads a photo, so its SDK is loaded on demand —
 * that keeps it off the critical path for people on slow phones and networks.
 */
let storagePromise;
export function getStorageLazy() {
  storagePromise ||= import("firebase/storage").then((m) => {
    const storage = m.getStorage(app);
    if (sameOriginEmulators) {
      m.connectStorageEmulator(storage, here.hostname, here.port || (here.protocol === "https:" ? 443 : 80));
      storage._protocol = here.protocol.slice(0, -1); // the SDK assumes http for emulators
    } else if (useEmulators) {
      m.connectStorageEmulator(storage, emulatorHost, 9199);
    }
    return { storage, ...m };
  });
  return storagePromise;
}
