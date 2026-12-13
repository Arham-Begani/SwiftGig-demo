import { checkLive } from "./lib/config.mjs";
import { pool } from "./lib/store.mjs";
checkLive();
try {
  await pool().query("SELECT kind, id FROM saarthi.records LIMIT 0");
  await pool().query("SELECT owner FROM saarthi.media LIMIT 0");
  await pool().query("SELECT bucket FROM saarthi.limits LIMIT 0");
  const { rows } = await pool().query(
    "SELECT current_user, rolsuper, rolbypassrls FROM pg_roles WHERE rolname=current_user",
  );
  if (!rows.length || rows[0].rolsuper || rows[0].rolbypassrls) throw Error();
  const check = await pool()
    .query(`SELECT bool_and(has_table_privilege(current_user,'saarthi.'||t,priv)) AS ok
 FROM unnest(ARRAY['records','limits','media']) AS t CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) AS priv`);
  if (!check.rows[0].ok) throw Error();
  console.log("Configuration and database checks passed.");
} catch {
  console.error("Database preflight failed. Check TLS, schema and restricted application role.");
  process.exitCode = 1;
} finally {
  await pool().end();
  delete globalThis.saarthiDb;
}
if (process.exitCode) throw new Error("Startup checks failed");
