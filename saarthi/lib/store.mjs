import pg from "pg";
import { demo, empty } from "./seed.mjs";
import { requireThat } from "./jobs.mjs";
export const sandbox = process.env.SAARTHI_DEMO === "1";
const fresh = () => ({ ...empty(), inbox: [] });
const db = () => {
  requireThat(process.env.DATABASE_URL && !sandbox, "setup");
  return (globalThis.saarthiDb ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 }));
};
export async function transaction(fn) {
  if (sandbox) {
    const current = (globalThis.saarthiDemo ??= { ...demo(), inbox: [] });
    const s = structuredClone(current);
    const result = fn(s);
    globalThis.saarthiDemo = s;
    return result;
  }
  const client = await db().connect();
  try {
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
    for (const { kind, id, doc } of (await query("SELECT kind,id,doc FROM saarthi.records")).rows) {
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
  return (await db().query("SELECT mime,bytes FROM saarthi.media WHERE id=$1", [id])).rows[0];
}
