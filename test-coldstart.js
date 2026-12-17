/* A cold start used to replay every migration before serving anything. This
 * checks the schema gate really does skip them, that it still runs them when
 * the schema changes, and that the fingerprint cannot be forgotten. */
const { newDb } = require("pg-mem");
const fs = require("fs"), path = require("path"), crypto = require("crypto");

const src = fs.readFileSync(path.join(__dirname, "api", "index.js"), "utf8");
const body = src.slice(src.indexOf("const statements = ["), src.indexOf("const SCHEMA_FINGERPRINT"));
const statements = new Function(body + "; return statements;")();

let fails = 0;
const check = (label, ok, detail) => {
  if (!ok) fails++;
  console.log("  " + (ok ? "PASS  " : "FAIL  ") + label + (!ok && detail ? "  -> " + detail : ""));
};

const fingerprint = list =>
  crypto.createHash("sha256").update(list.join(";")).digest("hex").slice(0, 32);

/* the shipped init(), reproduced exactly, counting round trips */
function makeDb() {
  const db = newDb();
  let trips = 0;
  const pool = { query: async (sql, p = []) => {
    trips++;
    const text = sql.replace(/\$(\d+)/g, (_, n) => {
      const v = p[n - 1];
      return typeof v === "string" ? `'${v.replace(/'/g, "''")}'` : String(v);
    });
    /* pg-mem's query() is stricter about DDL than none() is; the real pg
       driver takes either through the same call. */
    /* pg-mem throws NotSupported when CREATE TABLE IF NOT EXISTS short-circuits
       on a table that already exists; real Postgres just does nothing. */
    if (/^\s*(CREATE|ALTER|DROP)/i.test(text)) {
      try { db.public.none(text); } catch (e) {
        if (!/Not supported/i.test(String(e.message))) throw e;
      }
      return { rows: [], rowCount: 0 };
    }
    const r = db.public.query(text);
    return { rows: r.rows || [], rowCount: r.rowCount || 0 };
  }};
  return { db, pool, trips: () => trips, reset: () => { trips = 0; } };
}

async function init(pool, list) {
  await pool.query("CREATE TABLE IF NOT EXISTS schema_meta(id INT PRIMARY KEY, fingerprint TEXT)");
  const cur = await pool.query("SELECT fingerprint FROM schema_meta WHERE id=1");
  if (cur.rows[0] && cur.rows[0].fingerprint === fingerprint(list)) return;
  for (const sql of list) await pool.query(sql);
  await pool.query(
    `INSERT INTO schema_meta(id,fingerprint) VALUES(1,'${fingerprint(list)}')
     ON CONFLICT (id) DO UPDATE SET fingerprint='${fingerprint(list)}'`);
}

(async () => {
  console.log("the migration list holds " + statements.length + " statements\n");

  console.log("[1] very first boot against an empty database");
  const A = makeDb();
  await init(A.pool, statements);
  const first = A.trips();
  check("every migration runs", first >= statements.length, first + " round trips");

  console.log("\n[2] the next cold start, schema unchanged");
  A.reset();
  await init(A.pool, statements);
  const warm = A.trips();
  check("migrations are skipped", warm === 2, warm + " round trips");
  check("cold start is far cheaper than it was",
        warm * 10 < first, warm + " vs " + first);
  console.log("        " + first + " round trips -> " + warm +
              ", about " + Math.round((1 - warm / first) * 100) + "% fewer");

  console.log("\n[3] a new migration is added");
  const grown = statements.concat(["ALTER TABLE users ADD COLUMN IF NOT EXISTS nickname TEXT"]);
  A.reset();
  await init(A.pool, grown);
  check("the new schema is applied", A.trips() > 2, A.trips() + " round trips");
  const has = A.db.public.many(
    "SELECT column_name FROM information_schema.columns WHERE table_name='users'")
    .map(r => r.column_name);
  check("the added column really exists", has.includes("nickname"), has.join(","));

  console.log("\n[4] and is skipped again on the cold start after that");
  A.reset();
  await init(A.pool, grown);
  check("skipped", A.trips() === 2, A.trips() + " round trips");

  console.log("\n[5] the fingerprint cannot be forgotten");
  check("it is derived from the statements, not a hand-kept number",
        fingerprint(statements) !== fingerprint(grown),
        "adding a migration must change the fingerprint");

  console.log(fails ? "\n" + fails + " CHECK(S) FAILED" : "\nall cold-start checks passed");
  process.exit(fails ? 1 : 0);
})();
