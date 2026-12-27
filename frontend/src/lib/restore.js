import { auth } from "./firebase";

/** Resolves to true if this browser turns out to have a saved sign-in. */
export const restoresSession = () => auth.authStateReady().then(() => Boolean(auth.currentUser));
