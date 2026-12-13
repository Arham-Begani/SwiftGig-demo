import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signOut as fbSignOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { PRIVATE_FIELDS, contactRef, migrateContactFields, normalizeUser } from "../lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authUser, setAuthUser] = useState(undefined); // undefined = still checking
  const [profile, setProfile] = useState(undefined);
  const [contact, setContact] = useState({});
  const signedOut = useRef(false); // true once the user deliberately signs out
  const [leaving, setLeaving] = useState(false); // true while the account is being deleted

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        rememberSignedIn(Boolean(u));
        setAuthUser(u || null);
      }),
    []
  );

  useEffect(() => {
    if (!authUser) {
      setProfile(authUser === null ? null : undefined);
      return undefined;
    }
    return onSnapshot(
      doc(db, "users", authUser.uid),
      { includeMetadataChanges: true },
      (snap) => {
        // "Not in this phone's cache" isn't "no profile": wait for the server before
        // sending anyone to onboarding (matters when the app is opened offline).
        if (!snap.exists() && snap.metadata.fromCache) return;
        setProfile(snap.exists() ? snap.data() : {});
      },
      (err) => {
        console.error("Profile listener failed", err);
        setProfile({});
      }
    );
  }, [authUser]);

  // Private contact details (phone, UPI, email) live in their own doc.
  useEffect(() => {
    if (!authUser) {
      setContact({});
      return undefined;
    }
    return onSnapshot(
      contactRef(authUser.uid),
      (snap) => setContact(snap.exists() ? snap.data() : {}),
      () => setContact({})
    );
  }, [authUser]);

  // One-time move of contact details off the public profile for older accounts.
  const hasLegacyContact = !!profile && PRIVATE_FIELDS.some((k) => k in profile);
  useEffect(() => {
    if (authUser && hasLegacyContact) migrateContactFields(authUser.uid, profile).catch((e) => console.warn("contact migration", e));
  }, [authUser, hasLegacyContact, profile]);

  const value = useMemo(() => {
    const loading = authUser === undefined || (authUser && profile === undefined);
    let me = null;
    if (authUser && profile) {
      me = normalizeUser(authUser.uid, {
        email: authUser.email,
        displayName: authUser.displayName,
        photoURL: authUser.photoURL,
        ...profile,
        ...contact,
      });
    }
    return {
      loading,
      authUser,
      me,
      needsOnboarding: Boolean(authUser && profile && (!me?.role || !me?.city)),
      signedOutOnPurpose: () => signedOut.current,
      // While the account is being deleted, the app shows one steady screen instead of
      // reacting to the profile disappearing a moment before the login does.
      leaving,
      setLeaving: (v) => {
        if (v) signedOut.current = true;
        else if (auth.currentUser) signedOut.current = false; // deletion failed: still signed in
        setLeaving(v);
      },
      signOut: () => {
        signedOut.current = true;
        return fbSignOut(auth);
      },
    };
  }, [authUser, profile, contact, leaving]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/*
 * A hint, kept in localStorage, of whether this browser was signed in last time.
 * Firebase takes a moment to restore a session, so signed-out visitors at "/"
 * can see the landing page straight away instead of a blank loader.
 */
const HINT = "sg-signed-in";
function rememberSignedIn(on) {
  try {
    if (on) localStorage.setItem(HINT, "1");
    else localStorage.removeItem(HINT);
  } catch {
    // Storage can be blocked; the hint is only an optimisation.
  }
}
// eslint-disable-next-line react-refresh/only-export-components
export function maybeSignedIn() {
  try {
    return localStorage.getItem(HINT) === "1";
  } catch {
    return true;
  }
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
