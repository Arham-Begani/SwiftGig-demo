import { collection, doc, getDocs, limit, onSnapshot, orderBy, query, startAfter, where, limitToLast } from "firebase/firestore";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { db } from "./firebase";
import { useLiveDoc, useLiveQuery } from "./hooks";
import { contactRef, isExpired, jobAddressRef, normalizePost, normalizeUser } from "./api";
import { toDate } from "./format";

const byNewest = (field) => (a, b) => (toDate(b[field])?.getTime() || 0) - (toDate(a[field])?.getTime() || 0);

/** Merge two live queries (deduped by id). */
function useMerged(a, b, sortField) {
  return useMemo(() => {
    const map = new Map();
    [...a.data, ...b.data].forEach((d) => map.set(d.id, d));
    const data = [...map.values()];
    if (sortField) data.sort(byNewest(sortField));
    return { data, loading: a.loading || b.loading, error: a.error || b.error };
  }, [a, b, sortField]);
}

export function useOpenJobs(enabled = true) {
  const res = useLiveQuery(() => (enabled ? query(collection(db, "jobs"), where("status", "==", "open"), limit(300)) : null), [enabled], enabled && "open-jobs");
  return useMemo(
    () => ({ ...res, data: res.data.filter((j) => !isExpired(j)).sort(byNewest("createdAt")) }),
    [res]
  );
}

/** Jobs a worker has taken (new `workerId` field + legacy `acceptedBy`). */
export function useWorkerJobs(uid) {
  const a = useLiveQuery(() => (uid ? query(collection(db, "jobs"), where("workerId", "==", uid)) : null), [uid], uid && `jobs-worker-${uid}`);
  const b = useLiveQuery(() => (uid ? query(collection(db, "jobs"), where("acceptedBy", "==", uid)) : null), [uid], uid && `jobs-accepted-${uid}`);
  const merged = useMerged(a, b, "acceptedAt");
  // Withdrawn jobs keep neither field, but stale cache can briefly include them — filter defensively.
  return useMemo(
    () => ({ ...merged, data: merged.data.filter((j) => (j.workerId || j.acceptedBy) === uid) }),
    [merged, uid]
  );
}

export function useCustomerJobs(uid) {
  const res = useLiveQuery(() => (uid ? query(collection(db, "jobs"), where("employerId", "==", uid)) : null), [uid], uid && `jobs-customer-${uid}`);
  return useMemo(() => ({ ...res, data: [...res.data].sort(byNewest("createdAt")) }), [res]);
}

export function useJob(id) {
  return useLiveDoc(() => (id ? doc(db, "jobs", id) : null), [id], id && `job-${id}`);
}

export function useUserProfile(uid) {
  const res = useLiveDoc(() => (uid ? doc(db, "users", uid) : null), [uid], uid && `user-${uid}`);
  return useMemo(() => ({ ...res, data: res.data ? normalizeUser(res.data.id, res.data) : null }), [res]);
}

export function useWorkers() {
  const res = useLiveQuery(() => query(collection(db, "users"), where("role", "==", "worker"), limit(300)), [], "workers");
  return useMemo(() => ({ ...res, data: res.data.map((d) => normalizeUser(d.id, d)) }), [res]);
}

export function useReviews(workerId) {
  const res = useLiveQuery(() => (workerId ? query(collection(db, "reviews"), where("workerId", "==", workerId), limit(100)) : null), [workerId], workerId && `reviews-${workerId}`);
  return useMemo(() => ({ ...res, data: [...res.data].sort(byNewest("createdAt")) }), [res]);
}

/** A worker's Gig World posts, newest first. Publicly readable. */
export function useWorkerPosts(workerId) {
  const res = useLiveQuery(() => (workerId ? query(collection(db, "work_updates"), where("workerId", "==", workerId), limit(60)) : null), [workerId], workerId && `posts-${workerId}`);
  return useMemo(() => ({ ...res, data: res.data.filter((p) => p.imageUrl).map(normalizePost).sort(byNewest("timestamp")) }), [res]);
}

/**
 * A private document that becomes readable a moment after something else changes
 * (a job being accepted). A refusal is retried quietly a few times.
 */
function usePrivateDoc(makeRef, key) {
  const [state, setState] = useState({ data: null, loading: Boolean(key) });
  useEffect(() => {
    if (!key) {
      setState({ data: null, loading: false });
      return undefined;
    }
    let unsub = () => {};
    let timer;
    let tries = 0;
    const listen = () => {
      unsub = onSnapshot(
        makeRef(key),
        (snap) => setState({ data: snap.exists() ? snap.data() : null, loading: false }),
        () => {
          setState({ data: null, loading: false });
          if (tries++ < 4) timer = setTimeout(listen, 1500 * tries);
        }
      );
    };
    listen();
    return () => {
      clearTimeout(timer);
      unsub();
    };
  }, [makeRef, key]);
  return state;
}

/**
 * Someone's phone / UPI. Readable only once you share a job with them, and that
 * access lands a moment after the job is accepted, so a refusal is retried quietly.
 */
export function useContact(uid) {
  return usePrivateDoc(contactRef, uid);
}

/** A job's exact address: only the customer and the worker who took the job can read it. */
export function useJobAddress(jobId) {
  return usePrivateDoc(jobAddressRef, jobId);
}

/**
 * Gig World feed: newest posts first, a page at a time (keeps data use low on slow networks).
 * Filters by trade and/or city use composite indexes (firestore.indexes.json).
 */
const feedCache = new Map(); // filter → what was on screen, so coming back doesn't start over
const FEED_FRESH_MS = 2 * 60 * 1000;
/** Call after adding a post, so it shows up when the feed opens. */
export const clearFeedCache = () => feedCache.clear();

export function useFeed({ trade = "", cityKey = "" } = {}, pageSize = 12) {
  const key = `${trade}|${cityKey}`;
  const [state, setState] = useState(() => {
    const kept = feedCache.get(key);
    return { items: kept?.items || [], loading: !kept, more: false, done: kept?.done || false, error: null };
  });
  const cursor = useRef(null);
  const busy = useRef(false);
  const generation = useRef(0); // bumps on every filter change / refresh

  const load = useCallback(
    async (reset, keepItems = false) => {
      // A fresh load always wins; "show more" waits its turn.
      if (!reset && busy.current) return;
      const gen = reset ? ++generation.current : generation.current;
      busy.current = true;
      if (!keepItems) setState((s) => ({ ...s, loading: reset, more: !reset, error: null, ...(reset ? { items: [], done: false } : {}) }));
      if (reset) cursor.current = null;
      try {
        const parts = [collection(db, "work_updates")];
        if (trade) parts.push(where("trade", "==", trade));
        if (cityKey) parts.push(where("cityKey", "==", cityKey));
        parts.push(orderBy("timestamp", "desc"));
        if (cursor.current) parts.push(startAfter(cursor.current));
        parts.push(limit(pageSize));
        const snap = await getDocs(query(...parts));
        if (gen !== generation.current) return; // filters changed while this was on its way — drop it
        cursor.current = snap.docs.at(-1) || cursor.current;
        const page = snap.docs.map((d) => normalizePost({ id: d.id, ...d.data() })).filter((p) => p.full);
        const done = snap.docs.length < pageSize;
        setState((s) => {
          const items = reset ? page : [...s.items, ...page];
          feedCache.set(key, { items, done, cursor: cursor.current, at: Date.now() });
          return { ...s, items, loading: false, more: false, done };
        });
      } catch (error) {
        if (gen !== generation.current) return;
        console.error("Feed failed", error);
        if (keepItems) return;
        setState((s) => ({ ...s, loading: false, more: false, error }));
      } finally {
        if (gen === generation.current) busy.current = false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, pageSize]
  );

  useEffect(() => {
    const kept = feedCache.get(key);
    if (!kept) {
      load(true);
      return;
    }
    generation.current++;
    busy.current = false;
    cursor.current = kept.cursor;
    setState({ items: kept.items, loading: false, more: false, done: kept.done, error: null });
    if (Date.now() - kept.at > FEED_FRESH_MS) load(true, true);
  }, [load, key]);

  const edit = useCallback(
    (change) =>
      setState((s) => {
        const items = change(s.items);
        const kept = feedCache.get(key);
        if (kept) feedCache.set(key, { ...kept, items });
        return { ...s, items };
      }),
    [key]
  );
  const patch = useCallback((id, fn) => edit((items) => items.map((p) => (p.id === id ? fn(p) : p))), [edit]);
  const remove = useCallback((id) => edit((items) => items.filter((p) => p.id !== id)), [edit]);
  return { ...state, loadMore: () => load(false), refresh: () => load(true), patch, remove };
}

/** Which of these posts has the viewer already respected? Returns a Set of post ids. */
export function useMyRespects(uid, postIds) {
  const [set, setSet] = useState(() => new Set());
  const idsKey = postIds.join(",");
  useEffect(() => {
    if (!uid || !postIds.length) return undefined;
    let cancelled = false;
    (async () => {
      const found = new Set();
      for (let i = 0; i < postIds.length; i += 30) {
        const chunk = postIds.slice(i, i + 30);
        try {
          const snap = await getDocs(query(collection(db, "respects"), where("uid", "==", uid), where("postId", "in", chunk)));
          snap.docs.forEach((d) => found.add(d.data().postId));
        } catch (e) {
          console.warn("respects", e);
        }
      }
      if (!cancelled) setSet(found);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, idsKey]);
  return [set, setSet];
}

export function useConversations(uid) {
  const a = useLiveQuery(() => (uid ? query(collection(db, "conversations"), where("employerId", "==", uid)) : null), [uid], uid && `chats-customer-${uid}`);
  const b = useLiveQuery(() => (uid ? query(collection(db, "conversations"), where("workerId", "==", uid)) : null), [uid], uid && `chats-worker-${uid}`);
  const merged = useMerged(a, b);
  return useMemo(() => {
    const data = [...merged.data].sort(
      (x, y) => (toDate(y.lastMessageTime || y.updatedAt)?.getTime() || 0) - (toDate(x.lastMessageTime || x.updatedAt)?.getTime() || 0)
    );
    return { ...merged, data };
  }, [merged]);
}

export function useMessages(conversationId) {
  return useLiveQuery(
    () => (conversationId ? query(collection(db, "conversations", conversationId, "messages"), orderBy("timestamp", "asc"), limitToLast(300)) : null),
    [conversationId],
    conversationId && `messages-${conversationId}`
  );
}

export function useNotifications(uid) {
  const res = useLiveQuery(() => (uid ? query(collection(db, "notifications"), where("userId", "==", uid), limit(200)) : null), [uid], uid && `notifications-${uid}`);
  return useMemo(() => ({ ...res, data: [...res.data].sort(byNewest("createdAt")) }), [res]);
}
