/* The welcome bonus is real money leaving the business, so the rules that
 * stop it being farmed are worth testing rather than reading. Runs the REAL
 * helper from api/index.js against an in-memory Postgres. */
const { newDb } = require("pg-mem");
const fs = require("fs"), path = require("path");

const src = fs.readFileSync(path.join(__dirname, "api", "index.js"), "utf8");
const grab = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
const { onDepositCredited, looksSafaricom, msisdn } = new Function(
  grab("const SAFARICOM_PREFIXES", "const BOOL_KEYS") +
  grab("async function onDepositCredited", "/* Nominating the M-Pesa number") +
  "\n return { onDepositCredited, looksSafaricom, msisdn };")();

const db = newDb();
db.public.none(`
  CREATE TABLE users(id SERIAL PRIMARY KEY, full_name TEXT, id_number TEXT,
    phone TEXT, mpesa_phone TEXT, mpesa_locked BOOLEAN DEFAULT false,
    balance BIGINT DEFAULT 0, winnings BIGINT DEFAULT 0,
    bonus_given BOOLEAN DEFAULT false, bonus_wager_left BIGINT DEFAULT 0);
  CREATE TABLE tx(id SERIAL PRIMARY KEY, user_id INT, kind TEXT, amount BIGINT,
    ref TEXT UNIQUE, status TEXT, phone TEXT, note TEXT, created BIGINT);
`);
const lit = v => v === null || v === undefined ? "NULL"
  : typeof v === "boolean" ? (v ? "TRUE" : "FALSE")
  : typeof v === "string" ? `'${v.replace(/'/g, "''")}'` : String(v);
/* pg-mem's many() returns no rowCount for an UPDATE, and the helper relies on
   rowCount to decide whether it actually claimed the bonus. query() reports it
   the way the real pg driver does. */
const client = {
  query: async (sql, p = []) => {
    const text = sql.replace(/\$(\d+)/g, (_, n) => lit(p[n - 1]));
    const r = db.public.query(text);
    return { rows: r.rows || [], rowCount: r.rowCount != null ? r.rowCount : (r.rows || []).length };
  },
};
const ST = { signup_bonus: 100, signup_bonus_min: 100, signup_bonus_wager: 1 };
const U = id => db.public.many(`SELECT * FROM users WHERE id=${id}`)[0];
const add = (id, name, idno, phone) => db.public.none(
  `INSERT INTO users(id,full_name,id_number,phone,mpesa_phone) VALUES(${id},${lit(name)},${lit(idno)},${lit(phone)},${lit(phone)})`);

let fails = 0;
const check = (label, ok, detail) => {
  if (!ok) fails++;
  console.log("  " + (ok ? "PASS  " : "FAIL  ") + label + (!ok && detail ? "  -> " + detail : ""));
};
const K = c => "KSh " + (c / 100).toLocaleString();

console.log("[1] which numbers can actually receive an M-Pesa prompt");
for (const [n, want] of [["0725823064", true], ["0712345678", true], ["0110123456", true],
                         ["0790111222", true], ["0733445566", false], ["0100123456", false],
                         ["0750111222", false], ["0771234567", false]]) {
  const p = msisdn(n), got = looksSafaricom(p);
  check(n + " -> " + (want ? "Safaricom" : "not Safaricom"), got === want, String(got));
}

(async () => {
  console.log("\n[2] first KSh 100 deposit earns the bonus");
  add(1, "Victor Langat", "30500685", "254725823064");
  let paid = await onDepositCredited(client, U(1), 10000, "254725823064", ST);
  check("KSh 100 bonus credited", paid === 10000, K(paid));
  check("balance carries the bonus", Number(U(1).balance) === 10000, K(U(1).balance));
  check("marked as given", U(1).bonus_given === true);
  check("wagering set to 1x the bonus", Number(U(1).bonus_wager_left) === 10000, K(U(1).bonus_wager_left));
  check("M-Pesa number locked to the account", U(1).mpesa_locked === true);

  console.log("\n[3] the same player deposits again");
  paid = await onDepositCredited(client, U(1), 50000, "254725823064", ST);
  check("no second bonus", paid === 0, K(paid));

  console.log("\n[4] a deposit below the threshold earns nothing");
  add(2, "Grace Akinyi", "41930831", "254712000111");
  paid = await onDepositCredited(client, U(2), 5000, "254712000111", ST);
  check("KSh 50 deposit -> no bonus", paid === 0, K(paid));
  check("still claimable later", U(2).bonus_given === false);
  paid = await onDepositCredited(client, U(2), 10000, "254712000111", ST);
  check("KSh 100 deposit -> bonus", paid === 10000, K(paid));

  console.log("\n[5] the same person opens a second account");
  add(3, "V K Langat", "30500685", "254799888777");     // same national ID
  paid = await onDepositCredited(client, U(3), 20000, "254799888777", ST);
  check("same national ID gets nothing", paid === 0, K(paid));

  add(4, "Someone Else", "99887766", "254725823064");   // same M-Pesa number
  paid = await onDepositCredited(client, U(4), 20000, "254725823064", ST);
  check("same M-Pesa number gets nothing", paid === 0, K(paid));
  check("and the number is not stolen from account 1",
    U(4).mpesa_locked === false, "locked=" + U(4).mpesa_locked);

  console.log("\n[6] what the bonus actually costs");
  const RTP = 32;
  const cost = 100 - 100 * (1 - RTP / 100);
  console.log("    headline KSh 100; with 1x wagering at " + RTP + "% payout the house keeps " +
              (100 - RTP) + "% of the staked bonus,");
  console.log("    so the expected cost per player is about KSh " + cost.toFixed(0) +
              " (KSh 100 if wagering is turned off).");
  check("wagering is doing real work", cost < 100, "cost " + cost);

  console.log(fails ? "\n" + fails + " CHECK(S) FAILED" : "\nall bonus checks passed");
  process.exit(fails ? 1 : 0);
})();
