import pg from "pg";
import { demo, empty } from "./seed.mjs";
import { requireThat } from "./jobs.mjs";
import { demoMode, checkLive } from "./config.mjs";
export const sandbox = demoMode(process.env);
const fresh = () => ({ ...empty(), inbox: [] });
export const pool = () => {
  requireThat(process.env.DATABASE_URL && !sandbox, "setup");
  if (!globalThis.saarthiDb) checkLive();
  return (globalThis.saarthiDb ??= new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 8,
    ssl: { rejectUnauthorized: true },
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    lock_timeout: 5000,
    idle_in_transaction_session_timeout: 15000,
  }));
};
export async function transaction(fn, readOnly = false) {
  if (sandbox) {
    const current = (globalThis.saarthiDemo ??= { ...demo(), inbox: [] });
    if (readOnly) return fn(current);
    const s = structuredClone(current);
    const result = fn(s);
    globalThis.saarthiDemo = s;
    return result;
  }
  const client = await pool().connect();
  try {
    if (readOnly) {
      const s = fresh();
      const { rows } = await client.query(
        "SELECT kind,id,doc FROM saarthi.records WHERE kind IN ('jobs','workers','families','sessions','reports')",
      );
      for (const { kind, doc } of rows) s[kind].push(doc);
      s.jobs.sort((a, b) => b.created - a.created);
      return fn(s);
    }
    return await run(client, fn);
  } finally {
    client.release();
  }
}
// Small pilot. Serialize state changes, keep media outside the working set.
export async function run(client, fn) {
  const query = (sql, args) => client.query(sql, args);
  await query("BEGIN");
  try {
    await query("LOCK TABLE saarthi.records IN SHARE ROW EXCLUSIVE MODE");
    const s = fresh(),
      before = new Map();
    for (const { kind, id, doc } of (
      await query("SELECT kind,id,doc FROM saarthi.records WHERE kind<>'seen'")
    ).rows) {
      s[kind].push(doc);
      before.set(kind + ":" + id, JSON.stringify(doc));
    }
    s.jobs.sort((a, b) => b.created - a.created);
    const result = fn(s);
    const changed = [];
    for (const kind of Object.keys(fresh()))
      for (const doc of s[kind]) {
        const key = kind + ":" + doc.id;
        if (before.get(key) !== JSON.stringify(doc)) changed.push({ kind, id: doc.id, doc });
        before.delete(key);
      }
    if (before.size)
      await query("DELETE FROM saarthi.records WHERE kind||':'||id=ANY($1::text[])", [
        [...before.keys()],
      ]);
    if (changed.length)
      await query(
        "INSERT INTO saarthi.records SELECT * FROM jsonb_to_recordset($1) AS x(kind text,id text,doc jsonb) ON CONFLICT (kind,id) DO UPDATE SET doc=excluded.doc",
        [JSON.stringify(changed)],
      );
    if (s.sweep) {
      await query("DELETE FROM saarthi.records WHERE kind='seen' AND (doc->>'at')::bigint < $1", [
        Date.now() - 8 * 86400000,
      ]);
      await query("DELETE FROM saarthi.limits WHERE expires<now()");
      await query(`DELETE FROM saarthi.media m WHERE m.created<now()-interval '30 days' AND NOT EXISTS (
 SELECT 1 FROM saarthi.records WHERE (kind='workers' AND (doc->>'avatar'='/api/media/'||m.id OR doc->'photos' ? ('/api/media/'||m.id))) OR
 (kind='jobs' AND doc->>'photo'='/api/media/'||m.id))`);
    }
    if (s.eraseOwner) await query("DELETE FROM saarthi.media WHERE owner=$1", [s.eraseOwner]);
    for (const m of s.uploads || [])
      await query("INSERT INTO saarthi.media(id,owner,mime,bytes,transcript) VALUES($1,$2,$3,$4,$5)", [
        m.id,
        m.owner,
        m.mime,
        m.bytes,
        m.transcript,
      ]);
    await query("COMMIT");
    return result;
  } catch (error) {
    await query("ROLLBACK");
    throw error;
  }
}
export async function getMedia(id) {
  return (await pool().query("SELECT mime,bytes FROM saarthi.media WHERE id=$1", [id])).rows[0];
}
