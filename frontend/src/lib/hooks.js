import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { onSnapshot } from "firebase/firestore";

// A read can be refused for a moment while the thing it needs is still being
// created elsewhere (e.g. opening a chat right after accepting a job, before the
// conversation exists). Retry those quietly before showing an error.
const RETRY_DELAYS = [400, 800, 1500, 2500];

function subscribe(target, onData, onError) {
  let unsub = () => {};
  let timer;
  let attempt = 0;
  let stopped = false;
  const listen = () => {
    unsub = onSnapshot(target, onData, (error) => {
      if (stopped) return;
      if (error?.code === "permission-denied" && attempt < RETRY_DELAYS.length) {
        timer = setTimeout(listen, RETRY_DELAYS[attempt++]);
        return;
      }
      onError(error);
    });
  };
  listen();
  return () => {
    stopped = true;
    clearTimeout(timer);
    unsub();
  };
}

/**
 * Live Firestore query. `makeQuery` returns a Query (or null to skip).
 * Re-subscribes when `deps` change.
 */
export function useLiveQuery(makeQuery, deps) {
  const [state, setState] = useState({ data: [], loading: true, error: null });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const q = useMemo(makeQuery, deps);

  useEffect(() => {
    if (!q) {
      setState({ data: [], loading: false, error: null });
      return undefined;
    }
    setState((s) => ({ ...s, loading: true }));
    return subscribe(
      q,
      (snap) => setState({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() })), loading: false, error: null }),
      (error) => {
        console.error("Query failed", error);
        setState({ data: [], loading: false, error });
      }
    );
  }, [q]);

  return state;
}

/** Live single document. */
export function useLiveDoc(makeRef, deps) {
  const [state, setState] = useState({ data: null, loading: true, error: null, exists: false });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const r = useMemo(makeRef, deps);

  useEffect(() => {
    if (!r) {
      setState({ data: null, loading: false, error: null, exists: false });
      return undefined;
    }
    setState((s) => ({ ...s, loading: true }));
    return subscribe(
      r,
      (snap) => setState({ data: snap.exists() ? { id: snap.id, ...snap.data() } : null, loading: false, error: null, exists: snap.exists() }),
      (error) => {
        console.error("Doc failed", error);
        setState({ data: null, loading: false, error, exists: false });
      }
    );
  }, [r]);

  return state;
}

const mq = typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)") : null;
export function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      mq?.addEventListener("change", cb);
      return () => mq?.removeEventListener("change", cb);
    },
    () => mq?.matches ?? false
  );
}

/** Re-renders every `ms` so relative times ("5m ago") stay fresh. */
export function useNow(ms = 60000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
