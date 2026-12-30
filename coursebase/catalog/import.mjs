import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
const read = (p) => readFileSync(p, "utf8");
const rows = read("catalog/courses.jsonl")
  .trimEnd()
  .split("\n")
  .map((x) => JSON.parse(x));
const seen = new Set(),
  depts = new Map(),
  schools = new Set();
for (const [abbr, code, name, dep, credits] of rows) {
  assert(
    /^[A-Z0-9-]{2,18}$/.test(code) && name.trim() && typeof dep === "string",
  );
  assert(
    credits === null ||
      (Number.isInteger(credits) && credits >= 0 && credits <= 50),
  );
  assert(!seen.has(abbr + ":" + code));
  seen.add(abbr + ":" + code);
  schools.add(abbr);
  if (dep) depts.set(abbr + ":" + dep, [abbr, dep]);
}
const output = [read("schools.sql")];
function emit(data, statement) {
  for (let i = 0; i < data.length; i += 400) {
    const json = JSON.stringify(data.slice(i, i + 400)).replaceAll("'", "''");
    const sql = statement.replace("DATA", () => "'" + json + "'") + ";";
    assert(Buffer.byteLength(sql) < 95000);
    output.push(sql);
  }
}
emit(
  [...depts.values()],
  "INSERT INTO departments(sid,name) SELECT s.id,j.value->>1 FROM json_each(DATA) j JOIN schools s ON s.abbr=j.value->>0 WHERE true ON CONFLICT(sid,name) DO NOTHING",
);
emit(
  rows,
  "INSERT INTO courses(sid,code,name,did,credits) SELECT s.id,j.value->>1,j.value->>2,d.id,j.value->>4 FROM json_each(DATA) j JOIN schools s ON s.abbr=j.value->>0 LEFT JOIN departments d ON d.sid=s.id AND d.name=j.value->>3 WHERE true ON CONFLICT(sid,code) DO NOTHING",
);
const sql = output.join("\n");
const db = new DatabaseSync(":memory:");
db.exec(read("migrations/0001.sql"));
db.exec(sql);
assert.equal(db.prepare("SELECT COUNT(*) n FROM courses").get().n, rows.length);
assert.equal(
  db.prepare("SELECT COUNT(*) n FROM schools").get().n,
  schools.size,
);
assert.equal(
  db.prepare("SELECT COUNT(*) n FROM courses WHERE did IS NULL").get().n,
  rows.filter((r) => !r[3]).length,
);
assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
db.close();
console.log("Checked", rows.length, "courses for", schools.size, "schools");
writeFileSync("catalog.generated.sql", sql);
if (process.argv.includes("--local")) {
  const run = (args) =>
    execFileSync(
      process.execPath,
      [
        "node_modules/wrangler/bin/wrangler.js",
        "d1",
        ...args,
        "--local",
        "--persist-to",
        ".wrangler/catalog",
      ],
      { stdio: ["inherit", "inherit", "inherit"] },
    );
  run(["migrations", "apply", "DB"]);
  run(["execute", "DB", "--file=catalog.generated.sql"]);
  run([
    "execute",
    "DB",
    "--command=SELECT count(*) courses,count(distinct sid) schools FROM courses",
  ]);
}
