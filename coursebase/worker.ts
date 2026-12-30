import { Hono } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { bodyLimit } from "hono/body-limit";
import { drizzle } from "drizzle-orm/d1";
import { sql } from "drizzle-orm";
import { z } from "zod";
const app = new Hono<{ Bindings: { DB: D1Database } }>();
const str = z.string().trim().min(1).max(120),
  id = z
    .union([z.string().regex(/^[0-9]+$/), z.number()])
    .transform(Number)
    .pipe(z.number().int().positive()),
  score = id.refine((n) => n <= 5);
const profile = z.object({
  name: str.max(40),
  avatar: z.coerce.number().int().min(0).max(5),
});
const course = z.object({
  sid: id,
  code: str
    .transform((s) => s.toUpperCase().replace(/\s/g, ""))
    .pipe(z.string().regex(/^[A-Z0-9-]{2,18}$/)),
  name: str.max(200),
  department: z.string().trim().max(80).optional().default(""),
  credits: z.preprocess(
    (x) => (x == null || x === "" ? null : x),
    z.coerce.number().int().min(0).max(50).nullable(),
  ),
});
const prof = (s: string) =>
  s
    .normalize("NFKC")
    .trim()
    .replace(/^(?:(?:dr|professor|prof|mr|mrs|ms|doctor)\.?\s+)+/i, "")
    .replace(/\s+/g, " ");
const key = (s: string) => prof(s).toLowerCase().replace(/[\s.]/g, "");
const random = () => crypto.randomUUID() + crypto.randomUUID();
const bytes = (s: string) => new TextEncoder().encode(s);
const hex = (b: ArrayBuffer) =>
  Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );
const digest = async (s: string) =>
  hex(await crypto.subtle.digest("SHA-256", bytes(s)));
async function hash(p: string, salt = random()) {
  const k = await crypto.subtle.importKey("raw", bytes(p), "PBKDF2", false, [
    "deriveBits",
  ]);
  return (
    salt +
    ":" +
    hex(
      await crypto.subtle.deriveBits(
        {
          name: "PBKDF2",
          salt: bytes(salt),
          iterations: 600000,
          hash: "SHA-256",
        },
        k,
        256,
      ),
    )
  );
}
const stats = sql`count(r.id) n,avg(r.w) w,avg(r.d) d,avg(r.e) e,avg(r.l) l,avg(r.w+r.d)/2 difficulty,avg(r.e+r.l)/2 quality,case when count(r.hours)>=2 then avg(r.hours) end hours,max(r.created) recent`;
app.onError((e, c) => {
  if (e instanceof z.ZodError)
    return c.json(
      {
        error:
          "Check " +
          (e.issues[0].path.join(".") || "input") +
          " — " +
          e.issues[0].message,
      },
      400,
    );
  if (
    /constraint|unique/i.test(
      [e.message, e.cause, (e.cause as any)?.cause].join(" "),
    )
  )
    return c.json(
      {
        error:
          "Duplicate or linked record. Check existing entries before making this change.",
      },
      409,
    );
  console.error(e.name);
  return c.json({ error: "Request failed. Please try again." }, 500);
});
app.use("/api/*", bodyLimit({ maxSize: 16384 }));
app.all("/api/:route", async (c) => {
  c.header("Cache-Control", "no-store");
  const db = drizzle(c.env.DB),
    one = (q: ReturnType<typeof sql>) => db.get<any>(q),
    all = (q: ReturnType<typeof sql>) => db.all<any>(q);
  const route = c.req.param("route"),
    q = c.req.query(),
    token = await digest(getCookie(c, "session") || "");
  const me = getCookie(c, "session")
    ? await one(
        sql`select u.id,u.name,u.avatar,u.admin from users u join sessions s on u.id=s.uid where s.id=${token} and s.expires>unixepoch() and blocked=0`,
      )
    : null;
  const fail = (error: string, status: 400 | 403 | 404 | 429 = 400) =>
    c.json({ error }, status);
  const good = () => c.json({ ok: true });
  const sid = Number(q.sid) || 0,
    cid = Number(q.cid) || 0,
    uid = Number(q.uid) || 0,
    search = (q.q || "").trim().slice(0, 100),
    like = "%" + search + "%",
    page = sql`limit 13 offset ${Math.max(0, Math.min(100000, Math.floor(Number(q.page) || 0))) * 12}`;
  if (c.req.method === "GET") {
    if (route === "me")
      return c.json({
        me: me ?? null,
        demo: !!(await one(sql`select * from demo limit 1`)),
      });
    if (route === "schools")
      return c.json(
        await all(
          sql`select s.*,
(select count(*) from courses where sid=s.id) courses,
(select count(*) from reviews r join courses c on c.id=r.cid where c.sid=s.id) n
from schools s where (s.name like ${like} or s.abbr like ${like}) and (${sid}=0 or s.id=${sid}) order by s.id ${page}`,
        ),
      );
    if (route === "departments" || route === "professors") {
      const table = sql.raw(route);
      return c.json(
        await all(
          sql`select t.*,s.abbr from ${table} t join schools s on s.id=t.sid where (${sid}=0 or t.sid=${sid}) and t.name like ${like} and (${cid}=0 or exists(select 1 from teaching where pid=t.id and cid=${cid})) order by t.name ${page}`,
        ),
      );
    }
    if (route === "courses") {
      let order = [
        "quality",
        "difficulty",
        "w",
        "d",
        "e",
        "l",
        "n",
        "recent",
      ].includes(q.sort!)
        ? q.sort!
        : "code";
      const filters = sql`from courses c join schools s on s.id=c.sid left join departments t on t.id=c.did where
        ${sid ? sql`c.sid=${sid} and` : sql.empty()}
        ${cid ? sql`c.id=${cid} and` : sql.empty()}
        ${q.department ? sql`t.name=${q.department} and` : sql.empty()}
        ${search ? sql`(c.code like ${like.replace(/\s/g, "")} or c.name like ${like} or s.name like ${like} or s.abbr like ${like})` : sql`1=1`}`;
      const fields = sql`c.*,s.name school,s.abbr,t.name department`;
      // Page before joining reviews when a rating sort is unnecessary.
      if (order === "code") {
        return c.json(
          await all(sql`with matches as (
          select ${fields} ${filters} order by c.code,c.id ${page}
        ) select m.*,${stats} from matches m left join reviews r on r.cid=m.id group by m.id order by m.code,m.id`),
        );
      }
      return c.json(
        await all(sql`with scores as (
        select r.cid,${stats} from reviews r group by r.cid
      ) select m.*,coalesce(a.n,0) n,a.w,a.d,a.e,a.l,a.difficulty,a.quality,a.hours,a.recent
      from (select ${fields} ${filters}) m left join scores a on a.cid=m.id
      order by ${sql.raw(order)} desc,m.code,m.id ${page}`),
      );
    }
    if (route === "reviews") {
      const order =
        new Map(
          Object.entries({
            oldest: "r.created",
            quality: "e+l desc",
            difficulty: "w+d desc",
            az: "p.name collate nocase",
            za: "p.name collate nocase desc",
          }),
        ).get(q.sort!) || "r.created desc";
      const where = sql`from reviews r where 1=1 ${cid ? sql`and r.cid=${cid}` : sql.empty()} ${uid ? sql`and r.uid=${uid}` : sql.empty()} ${Number(q.pid) ? sql`and r.pid=${Number(q.pid)}` : sql.empty()} and (${q.term || ""}='' or r.term=${q.term || ""}) and (${Number(q.year) || 0}=0 or r.year=${Number(q.year) || 0})`;
      const rows = await all(
        sql`select r.*,u.name,u.avatar,p.name professor,c.code,c.name title,c.sid,s.abbr from reviews r join users u on r.uid=u.id join courses c on c.id=r.cid join schools s on s.id=c.sid left join professors p on p.id=r.pid where r.id in (select r.id ${where}) order by ${sql.raw(order)},r.id desc ${page}`,
      );
      return c.json({
        rows,
        stats: await one(sql`select ${stats} ${where}`),
        user: uid
          ? await one(sql`select id,name,avatar from users where id=${uid}`)
          : null,
      });
    }
    if (route === "review" && me)
      return c.json(
        (await one(
          sql`select r.*,p.name professor from reviews r left join professors p on p.id=r.pid where r.id=${Number(q.id)} and uid=${me.id}`,
        )) || null,
      );
    if (route === "suggestions" && me)
      return c.json(
        await all(
          sql`select t.*,s.abbr from suggestions t join schools s on s.id=t.sid where (${me.admin && q.admin ? 1 : 0}=1 or t.uid=${me.id}) order by t.id desc ${page}`,
        ),
      );
    if (!me?.admin) return fail("Access denied", 403);
    if (route === "users")
      return c.json(
        await all(
          sql`select id,name,blocked,admin from users where name like ${like} order by id desc ${page}`,
        ),
      );
    if (route === "reports")
      return c.json(
        await all(
          sql`select t.*,r.body,r.cid from reports t join reviews r on r.id=t.rid order by t.id desc ${page}`,
        ),
      );
    return fail("Missing", 404);
  }
  if (
    c.req.method !== "POST" ||
    c.req.header("Origin") !== new URL(c.req.url).origin ||
    c.req.header("content-type")?.split(";")[0] !== "application/json"
  )
    return fail("Invalid origin or format", 403);
  const b = z
    .record(z.string(), z.any())
    .parse(await c.req.json().catch(() => null));
  const auth = route === "login" || route === "register";
  if (!auth && !me) return fail("Log in first", 403);
  if (auth || route === "save" || route === "suggest" || route === "report") {
    let time = Math.floor(Date.now() / 60000),
      bucket = await digest(
        (auth
          ? "auth" + (c.req.header("cf-connecting-ip") || "local")
          : route + me.id) +
          ":" +
          time,
      );
    let limit = await one(
      sql`insert into limits values(${bucket},1,${time * 60 + 120}) on conflict(id) do update set n=n+1 returning n`,
    );
    if (limit.n > 10) return fail("Please wait a minute and try again.", 429);
    if (Math.random() < 0.1)
      await c.env.DB.batch(
        ["limits", "sessions"].map((t) =>
          c.env.DB.prepare("delete from " + t + " where expires<unixepoch()"),
        ),
      );
  }
  const cookie = (v: string, maxAge: number) =>
    setCookie(c, "session", v, {
      httpOnly: true,
      sameSite: "Lax",
      secure: new URL(c.req.url).protocol === "https:",
      path: "/",
      maxAge,
    });
  if (route === "logout") {
    await db.run(sql`delete from sessions where id=${token}`);
    cookie("", 0);
    return good();
  }
  if (auth) {
    let username = str.regex(/^[\w.-]{3,32}$/).parse(b.username),
      password = z.string().min(10).max(128).parse(b.password);
    let u;
    if (route === "register") {
      let p = profile.parse(b);
      u = await one(
        sql`insert into users(username,password,name,avatar) values(${username},${await hash(password)},${p.name},${p.avatar}) returning id`,
      );
    } else {
      u = await one(sql`select * from users where username=${username}`);
      const actual = await hash(password, u?.password.split(":")[0]);
      if (
        !u ||
        u.blocked ||
        actual.length !== u.password.length ||
        !(crypto.subtle as any).timingSafeEqual(
          bytes(actual),
          bytes(u.password),
        )
      )
        return fail("Invalid login", 403);
    }
    const v = random();
    await db.run(
      sql`insert into sessions(id,uid,expires) values(${await digest(v)},${u.id},unixepoch()+604800)`,
    );
    cookie(v, 604800);
    return good();
  }
  if (route === "profile") {
    let p = profile.parse(b);
    await db.run(
      sql`update users set name=${p.name},avatar=${p.avatar} where id=${me.id}`,
    );
    return good();
  }
  if (route === "suggest") {
    const a = course.parse(b);
    if (
      await one(
        sql`select id from courses where sid=${a.sid} and code=${a.code}`,
      )
    )
      return fail("Course already listed");
    await db.run(
      sql`insert into suggestions(uid,sid,code,name,department,credits) values(${me.id},${a.sid},${a.code},${a.name},${a.department},${a.credits})`,
    );
    return good();
  }
  if (route === "report") {
    await db.run(
      sql`insert into reports(uid,rid,reason) values(${me.id},${id.parse(b.id)},${str.parse(b.reason)})`,
    );
    return good();
  }
  if (route === "delete") {
    if (
      !(await one(
        sql`delete from reviews where id=${id.parse(b.id)} and (uid=${me.id} or ${me.admin}=1) returning id`,
      ))
    )
      return fail("Access denied", 403);
    return good();
  }
  const stmt = (s: string, ...args: any[]) => c.env.DB.prepare(s).bind(...args);
  if (route === "save") {
    const a = z
      .object({
        cid: id,
        professor: z.string().trim().max(80).default(""),
        term: z.enum(["Spring", "Summer", "Fall", "Winter"]),
        year: id.refine((n) => n >= 1900 && n <= new Date().getFullYear()),
        w: score,
        d: score,
        e: score,
        l: score,
        body: z.string().trim().max(3000).default(""),
        hours: z.preprocess(
          (x) => (x === "" ? null : x),
          z.coerce.number().min(0).max(168).nullish(),
        ),
        grade: z
          .string()
          .regex(/^([A-F][+-]?|P|S|U|W|I)?$/)
          .default(""),
      })
      .parse(b);
    const school = await one(sql`select sid from courses where id=${a.cid}`);
    if (!school) return fail("Course unavailable");
    if (
      b.id &&
      !(await one(
        sql`select id from reviews where id=${id.parse(b.id)} and uid=${me.id} and cid=${a.cid}`,
      ))
    )
      return fail("Access denied", 403);
    let p = prof(a.professor),
      batch = [],
      pid = "NULL";
    if (a.professor) {
      if (!key(p) || p.length > 80) return fail("Enter a professor name");
      batch.push(
        stmt(
          "insert into professors(sid,name,key) values(?,?,?) on conflict do nothing",
          school.sid,
          p,
          key(p),
        ),
        stmt(
          "insert or ignore into teaching(cid,pid) select ?,id from professors where sid=? and key=?",
          a.cid,
          school.sid,
          key(p),
        ),
      );
      pid = "(select id from professors where sid=? and key=?)";
    }
    let args = [
      ...(p ? [school.sid, key(p)] : []),
      a.term,
      a.year,
      a.w,
      a.d,
      a.e,
      a.l,
      a.body,
      a.grade,
      a.hours ?? null,
    ];
    batch.push(
      b.id
        ? stmt(
            "update reviews set pid=" +
              pid +
              ",term=?,year=?,w=?,d=?,e=?,l=?,body=?,grade=?,hours=? where id=? and uid=?",
            ...args,
            Number(b.id),
            me.id,
          )
        : stmt(
            "insert into reviews(uid,cid,pid,term,year,w,d,e,l,body,grade,hours) values(?,?," +
              pid +
              ",?,?,?,?,?,?,?,?,?)",
            me.id,
            a.cid,
            ...args,
          ),
    );
    await c.env.DB.batch(batch);
    return good();
  }
  if (!me.admin || route !== "admin") return fail("Access denied", 403);
  const table = z
    .enum([
      "schools",
      "departments",
      "courses",
      "professors",
      "suggestions",
      "reports",
      "users",
    ])
    .parse(b.table);
  let i = b.id ? id.parse(b.id) : 0;
  if (
    table === "suggestions" &&
    (!i ||
      !(await one(
        sql`select id from suggestions where id=${i} and status='Pending'`,
      )))
  )
    return fail("This suggestion is already resolved");
  if (table === "users") {
    if (!i || i === me.id) return fail("Select another user");
    await c.env.DB.batch([
      stmt("update users set blocked=1-blocked where id=? and admin=0", i),
      stmt("delete from sessions where uid=?", i),
    ]);
  } else if (
    table === "suggestions" &&
    ["reject", "merge"].includes(b.action)
  ) {
    if (
      b.action === "merge" &&
      !(await one(
        sql`select c.id from courses c join suggestions t on c.sid=t.sid where t.id=${i} and c.id=${id.parse(b.target)}`,
      ))
    )
      return fail("Choose a course at this school");
    await db.run(
      sql`update suggestions set status=${b.action === "reject" ? "Rejected" : "Merged into #" + Number(b.target)} where id=${i}`,
    );
  } else if (b.action === "remove" && table !== "suggestions")
    await db.run(sql`delete from ${sql.raw(table)} where id=${i}`);
  else if (
    b.action === "merge" &&
    (table === "courses" || table === "professors")
  ) {
    const j = id.parse(b.target),
      col = table === "courses" ? "cid" : "pid",
      other = col === "cid" ? "pid" : "cid";
    if (
      j === i ||
      !(await one(
        sql`select id from ${sql.raw(table)} where id=${i} and sid=(select sid from ${sql.raw(table)} where id=${j})`,
      ))
    )
      return fail("Select a different entry at the same school");
    await c.env.DB.batch([
      stmt(
        "insert or ignore into teaching(" +
          col +
          "," +
          other +
          ") select ?," +
          other +
          " from teaching where " +
          col +
          "=?",
        j,
        i,
      ),
      stmt("update reviews set " + col + "=? where " + col + "=?", j, i),
      stmt("delete from " + table + " where id=?", i),
    ]);
  } else if (table === "courses" || table === "suggestions") {
    const a = course.parse(b),
      batch = [];
    if (a.department)
      batch.push(
        stmt(
          "insert or ignore into departments(sid,name) values(?,?)",
          a.sid,
          a.department,
        ),
      );
    let args = [a.code, a.name, a.credits, a.sid, a.department];
    if (table === "courses" && i)
      batch.push(
        stmt(
          "update courses set code=?,name=?,credits=?,did=(select id from departments where sid=? and name=?) where id=? and sid=?",
          ...args,
          i,
          a.sid,
        ),
      );
    else
      batch.push(
        stmt(
          "insert into courses(code,name,credits,did,sid) values(?,?,?,(select id from departments where sid=? and name=?),?)",
          ...args,
          a.sid,
        ),
      );
    if (table === "suggestions")
      batch.push(
        stmt(
          "update suggestions set status='Approved',code=?,name=?,sid=? where id=?",
          a.code,
          a.name,
          a.sid,
          i,
        ),
      );
    await c.env.DB.batch(batch);
  } else if (table === "schools") {
    const name = str.parse(b.name),
      abbr = str.max(10).parse(b.abbr).toUpperCase();
    await db.run(
      i
        ? sql`update schools set name=${name},abbr=${abbr} where id=${i}`
        : sql`insert into schools(name,abbr) values(${name},${abbr})`,
    );
  } else if (table === "departments" || table === "professors") {
    const name = str.parse(b.name),
      p = table === "professors",
      fields = p ? "name=?,key=?" : "name=?",
      args = p ? [str.parse(prof(name)), str.parse(key(name))] : [name];
    await (
      i
        ? stmt("update " + table + " set " + fields + " where id=?", ...args, i)
        : stmt(
            "insert into " +
              table +
              (p ? "(name,key,sid) values(?,?,?)" : "(name,sid) values(?,?)"),
            ...args,
            id.parse(b.sid),
          )
    ).run();
  } else return fail("Invalid operation");
  return good();
});
export default app;
