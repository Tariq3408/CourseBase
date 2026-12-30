import { Miniflare } from "miniflare";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "coursebase-"));
const start = () =>
  new Miniflare({
    modules: true,
    scriptPath: "dist/coursebase/index.js",
    compatibilityDate: "2026-04-01",
    d1Databases: ["DB"],
    d1Persist: dir,
  });
let mf = start(),
  cookie = "";
async function call(path, data, status = 200, origin = "https://example.org") {
  let res = await mf.dispatchFetch("https://example.org/api/" + path, {
    method: data ? "POST" : "GET",
    body: data ? JSON.stringify(data) : undefined,
    headers: { origin, cookie, "Content-Type": "application/json" },
  });
  const result = await res.text();
  assert.equal(res.status, status, path + " " + result.slice(0, 150));
  if (res.headers.has("set-cookie")) {
    assert.match(
      res.headers.get("set-cookie"),
      /HttpOnly.*Secure|Secure.*HttpOnly/i,
    );
    cookie = res.headers.get("set-cookie").split(";")[0];
  }
  return JSON.parse(result);
}
try {
  const db = await mf.getD1Database("DB");
  await db.exec(readFileSync("migrations/0001.sql", "utf8").trim());
  const user = {
    username: "testlogin",
    password: "testpassword",
    name: "Student",
    avatar: 2,
  };
  await call("register", user, 403, "https://foreign.example");
  await call("register", user);
  await call("register", user, 409);
  const old = cookie;
  await call("logout", {});
  cookie = old;
  assert.equal((await call("me")).me ?? null, null);
  await call("login", { ...user, password: "wrongpassword" }, 403);
  await call("login", user);
  await call("profile", { name: "New name", avatar: 4 });
  assert.equal((await call("me")).me.name, "New name");
  await call("admin", {}, 403);
  await db.exec("UPDATE users SET admin=1 WHERE id=1");
  const admin = cookie;
  await call("admin", { table: "schools", name: "College", abbr: "FL" });
  assert.equal((await call("schools?q=col")).length, 1);
  const course = {
    code: " ma c 2311 ",
    name: "Calculus I",
    sid: 1,
    department: "Math",
  };
  await call("suggest", course);
  await call("suggest", course, 409);
  await call("admin", { ...course, table: "suggestions", id: 1 });
  await call("suggest", course, 400);
  await call("admin", { ...course, table: "courses" }, 409);
  assert.equal(
    (await call("courses?q=mac&department=Math"))[0].code,
    "MAC2311",
  );
  await call("register", { ...user, username: "otherlogin" });
  const student = cookie;
  let review = { cid: 1, year: 2024, term: "Spring", w: 4, d: 2, e: 5, l: 4 };
  await call("save", { ...review, w: 6 }, 400);
  await call("save", { ...review, w: 2.5 }, 400);
  await call("save", review);
  await call("save", review, 409);
  await call("save", { ...review, professor: "Dr. Zoe West" });
  await call("save", { ...review, professor: "prof. ZOE   WEST" }, 409);
  await call("save", { ...review, professor: "Ash Lee", e: 1 });
  assert.equal((await call("professors?cid=1")).length, 2);
  let result = await call("reviews?cid=1&pid=1");
  assert.equal(result.stats.n, 1);
  assert.equal(result.stats.quality, 4.5);
  assert.equal(result.stats.difficulty, 3);
  assert.equal(
    (await call("reviews?cid=1&sort=za")).rows[0].professor,
    "Zoe West",
  );
  assert.equal(
    (await call("reviews?cid=1&sort=az")).rows.at(-1).professor,
    "Zoe West",
  );
  await call("save", { ...review, id: 1, w: 1 });
  assert.equal((await call("courses"))[0].w, 3);
  await call("delete", { id: 1 });
  assert.equal((await call("courses"))[0].n, 2);
  await call("reports", undefined, 403);
  cookie = admin;
  await call("save", { ...review, id: 2 }, 403);
  await call("report", { id: 2, reason: "Test" });
  assert.equal((await call("reports")).length, 1);
  await call("delete", { id: 2 });
  assert.equal((await call("reports")).length, 0);
  await call("admin", {
    table: "courses",
    sid: 1,
    code: "ABC1",
    name: "Alphabet",
  });
  assert.equal((await call("courses?sort=quality"))[1].quality, null);
  await call("admin", { table: "courses", action: "merge", id: 1, target: 2 });
  await mf.dispose();
  mf = start();
  cookie = student;
  assert.equal((await call("me")).me.id, 2);
  assert.equal((await call("reviews?cid=2")).stats.n, 1);
  await call("delete", { id: 3 });
  assert.equal((await call("courses"))[0].quality, null);
  if (process.env.BROWSER_TEST)
    await (await import("./browser.mjs")).browserTests(mf);
  console.log("Worker integration and D1 persistence passed");
} finally {
  await mf.dispose();
  rmSync(dir, { recursive: true, force: true });
}
