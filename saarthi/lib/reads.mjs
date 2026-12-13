import { profile } from "./common.mjs";
import { requireThat, home } from "./jobs.mjs";
import { session } from "./security.mjs";

// Keep phone numbers, exact addresses, private reviews and payment information out of public reads.
export async function publicProfile(client, slug) {
  const { rows } = await client.query(
    `
 SELECT kind, doc - ARRAY['phone','upi','last','until','rank','summary','month'] AS doc
 FROM saarthi.records WHERE kind='workers' AND id=$1
 UNION ALL
 SELECT kind, jsonb_build_object('worker',$1::text,'status','confirmed','area',doc->'area',
 'rating',doc->'rating','trade',doc->'trade','closed',doc->'closed','labels',doc->'labels',
 'issue',doc->'issue','publish',doc->'publish','photo',CASE WHEN doc->>'publish'='true' THEN doc->'photo' END)
 FROM saarthi.records WHERE kind='jobs' AND doc->>'worker'=$1 AND doc->>'status'='confirmed'`,
    [slug],
  );
  const w = rows.find((x) => x.kind === "workers")?.doc;
  if (!w) return null;
  const { available, ...visible } = profile(
    { jobs: rows.filter((x) => x.kind === "jobs").map((x) => x.doc) },
    w,
  );
  return visible;
}

export async function principal(client, id, admin) {
  const { rows } = await client.query(
    "SELECT doc FROM saarthi.records WHERE kind='sessions' AND id=$1",
    [id],
  );
  const auth = session({ sessions: rows.map((x) => x.doc) }, id, admin);
  requireThat(auth && (admin || auth.family), admin ? "unauthorized" : "login");
  return admin ? id : auth.family;
}

// Only the family, their regulars and the job history needed for those workers' public totals.
export async function familyView(client, id, now = Date.now()) {
  const { rows } = await client.query(
    `
 WITH me AS (
 SELECT f.doc, f.id FROM saarthi.records s JOIN saarthi.records f ON f.kind='families' AND f.id=s.doc->>'family'
 WHERE s.kind='sessions' AND s.id=$1 AND s.doc->>'admin'='false' AND (s.doc->>'expires')::bigint>$2
 ), mine AS (
 SELECT doc FROM saarthi.records WHERE kind='jobs' AND doc->>'family'=(SELECT id FROM me)
 ), known AS (
 SELECT doc->>'worker' AS id FROM mine UNION SELECT jsonb_array_elements_text(doc->'saved') FROM me
 )
 SELECT 'families' AS kind,doc FROM me
 UNION ALL SELECT 'workers',doc FROM saarthi.records WHERE kind='workers' AND id IN (SELECT id FROM known)
 UNION ALL SELECT 'jobs',doc FROM mine
 UNION ALL SELECT 'jobs',doc-ARRAY['family','comment','address','events','queue'] FROM saarthi.records
 WHERE kind='jobs' AND doc->>'worker' IN (SELECT id FROM known)
 AND doc->>'family' IS DISTINCT FROM (SELECT id FROM me)`,
    [id, now],
  );
  const s = { jobs: [], families: [], workers: [] };
  for (const { kind, doc } of rows) s[kind].push(doc);
  requireThat(s.families[0], "login");
  s.jobs.sort((a, b) => b.created - a.created);
  return home(s, s.families[0], now);
}

// Check authorization and read bytes in the same statement, including when consent changes.
export async function visibleImage(client, id, sessionId, now = Date.now()) {
  const { rows } = await client.query(
    `
 SELECT mime,bytes FROM saarthi.media WHERE id=$1 AND mime='image/webp' AND EXISTS(
 SELECT 1 FROM saarthi.records WHERE
 (kind='workers' AND (doc->>'avatar'=$2 OR doc->'photos' ? $2)) OR
 (kind='jobs' AND doc->>'photo'=$2 AND (
 (doc->>'status'='confirmed' AND doc->>'publish'='true') OR
 (doc->>'status' IN ('submitted','confirmed') AND doc->>'family'=(
 SELECT doc->>'family' FROM saarthi.records WHERE kind='sessions' AND id=$3 AND doc->>'admin'='false'
 AND (doc->>'expires')::bigint>$4
 )))))`,
    [id, "/api/media/" + id, sessionId, now],
  );
  return rows[0];
}
