import { createRoot } from "react-dom/client";
import { useState as state, useEffect, useContext, createContext } from "react";
import {
  BrowserRouter,
  Link as A,
  useNavigate,
  useLocation,
  useSearchParams,
} from "react-router-dom";
import {
  Layers,
  Search,
  ChevronDown,
  ChevronRight,
  BookOpen,
  CodeXml,
  Brain,
  Calculator,
  Leaf,
  FlaskConical,
  ChartSpline,
  Atom,
  Menu,
  Plus,
  MapPin,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
const ctx = createContext<any>({});
async function api(path: string, data?: any) {
  let r = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  let json: any = await r.json();
  if (!r.ok) throw Error(json.error || "Request failed");
  return json;
}
function useData(path: string) {
  const { version } = useContext(ctx),
    [result, set] = state<any>({});
  useEffect(() => {
    let ok = true;
    if (path)
      api(path)
        .then((data) => ok && set({ path, data }))
        .catch((e) => ok && set({ path, error: e.message }));
    return () => {
      ok = false;
    };
  }, [path, version]);
  if (result.path !== path) return;
  if (result.error) return null;
  return result.data;
}
const loading = (x: any) => (
  <p role="status">
    {x === null
      ? "Unable to load data. Please refresh."
      : x === undefined
        ? "Loading…"
        : "No results found."}
  </p>
);
const criteria: any = {
  w: "Workload",
  d: "Conceptual difficulty",
  e: "Engagement",
  l: "Learning value",
};
const sorts = {
  code: "Course code A–Z",
  recent: "Recently reviewed",
  quality: "Quality",
  difficulty: "Difficulty",
  ...criteria,
  n: "Most reviews",
};
const terms = ["Spring", "Summer", "Fall", "Winter"],
  avatars = ["🦊", "🐼", "🐳", "🐢", "🐨", "🐸"];
function useFilters() {
  const [p, set] = useSearchParams();
  return {
    q: Object.fromEntries(p),
    update: (values: any) => {
      p.delete("page");
      for (let k in values) values[k] ? p.set(k, values[k]) : p.delete(k);
      set(p, { replace: true });
    },
    query: p.toString(),
  };
}
function SearchBox({ placeholder = "Search courses" }) {
  const { q, update } = useFilters(),
    [value, set] = state(q.q || "");
  useEffect(() => set(q.q || ""), [q.q]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (value !== (q.q || "")) update({ q: value });
    }, 250);
    return () => clearTimeout(t);
  }, [value]);
  return (
    <div className="search">
      <Search />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );
}
const school = (x: any) => "/universities/" + x.id + "/" + x.abbr.toLowerCase(),
  course = (x: any) => "/courses/" + x.id + "/" + x.code.toLowerCase();
function Pages({ rows }: any) {
  let { q, update } = useFilters(),
    i = Number(q.page) || 0;
  return (
    <div className="flex gap-3 my-4">
      {i > 0 && (
        <button onClick={() => update({ page: i - 1 })}>Previous</button>
      )}
      {rows?.length > 12 && (
        <button onClick={() => update({ page: i + 1 })}>Next</button>
      )}
    </div>
  );
}
function Schools() {
  let { query } = useFilters(),
    rows = useData("schools?" + query);
  return (
    <>
      <h1>Florida universities</h1>
      <SearchBox placeholder="Search universities" />
      <div className="panel mt-5">
        {rows?.length
          ? rows.slice(0, 12).map((x: any) => (
              <A className="row" key={x.id} to={school(x)}>
                <b className={"badge " + x.abbr}>{x.abbr}</b>
                <div className="grow">
                  {x.name}
                  <small>
                    {x.courses} courses · {x.n} reviews
                  </small>
                </div>
                <ChevronRight />
              </A>
            ))
          : loading(rows)}
      </div>
      <Pages rows={rows} />
    </>
  );
}
function Scores({ x }: any) {
  return x.n ? (
    <div className="scores">
      {["quality", "difficulty"].map((k) => (
        <div key={k}>
          <strong className={k}>{x[k].toFixed(1)}</strong>
          <small>{k}</small>
        </div>
      ))}
    </div>
  ) : (
    <small>Not yet rated</small>
  );
}
const icons: any = {
  COP: CodeXml,
  PSY: Brain,
  MAC: Calculator,
  BSC: Leaf,
  CHM: FlaskConical,
  PHY: Atom,
  ECO: ChartSpline,
};
function Courses({ sid = "" }) {
  let { query, q, update } = useFilters(),
    rows = useData("courses?" + query + "&sid=" + (sid || q.sid || "")),
    uni = useData(sid ? "schools?sid=" + sid : "")?.[0];
  useEffect(() => {
    if (uni) document.title = uni.name + " | Coursebase";
    return () => {
      document.title = "Coursebase | Florida course ratings";
    };
  }, [uni]);
  return (
    <>
      <div className="head">
        <h1>{sid ? uni?.name : "Courses"}</h1>
        <A className="btn" to={"/suggest?sid=" + (sid || q.sid || "")}>
          <Plus />
          Suggest a course
        </A>
      </div>
      <div className="tools">
        <SearchBox />
        {!sid && (
          <Picker
            table="schools"
            label="All universities"
            id={q.sid}
            change={(x: any) => update({ sid: x?.id, department: "" })}
          />
        )}
        <Picker
          key={sid || q.sid}
          table="departments"
          sid={sid || q.sid}
          label="All departments / subjects"
          name={q.department}
          change={(x: any) => update({ department: x?.name })}
        />
        <Sort options={sorts} />
      </div>
      <div className="panel">
        {rows?.length
          ? rows.slice(0, 12).map((x: any) => {
              let prefix = x.code.slice(0, 3),
                Icon = icons[prefix] || BookOpen;
              return (
                <A className="row course" key={x.id} to={course(x)}>
                  <span className={"badge " + prefix}>
                    <Icon />
                  </span>
                  <div className="grow">
                    <b>{x.code}</b>
                    <span className="dash"> — </span>
                    <span>{x.name}</span>
                    <small>
                      {x.school} <i>·</i> {x.n} reviews
                    </small>
                  </div>
                  <Scores x={x} />
                  <ChevronRight />
                </A>
              );
            })
          : loading(rows)}
      </div>
      <Pages rows={rows} />
    </>
  );
}
function Sort({ options }: any) {
  let { q, update } = useFilters();
  return (
    <select
      aria-label="Sort by"
      value={q.sort}
      onChange={(e) => update({ sort: e.target.value })}
    >
      {Object.keys(options).map((k) => (
        <option key={k} value={k}>
          {options[k]}
        </option>
      ))}
    </select>
  );
}
function Home() {
  const nav = useNavigate(),
    [open, show] = state(false),
    [text, type] = state(""),
    [query, search] = state(""),
    [page, setPage] = state(0),
    [active, highlight] = state(-1);
  useEffect(() => {
    const t = setTimeout(() => {
      search(text);
      setPage(0);
    }, 200);
    return () => clearTimeout(t);
  }, [text]);
  const data = useData(
    "schools?q=" + encodeURIComponent(query) + "&page=" + page,
  );
  const rows = text === query ? data?.slice(0, 12) : undefined;
  useEffect(() => {
    document
      .getElementById("campus-" + active)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);
  function move(n: number) {
    setPage(n);
    highlight(-1);
    document.getElementById("campus-search")?.focus();
  }
  return (
    <section className="hero selection">
      <div className="eyebrow">
        <MapPin /> Florida colleges
      </div>
      <h1>
        Choose your <em>university.</em>
      </h1>
      <div
        className="campus"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) show(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") show(false);
        }}
      >
        <div
          className="search big"
          onClick={(e) => {
            if (!(e.target as Element).closest("button")) {
              e.currentTarget.querySelector("input")?.focus();
              show(true);
            }
          }}
        >
          <Search />
          <input
            id="campus-search"
            role="combobox"
            aria-label="Search universities"
            aria-expanded={open}
            aria-controls="campuses"
            aria-autocomplete="list"
            aria-activedescendant={
              open && active >= 0 ? "campus-" + active : undefined
            }
            placeholder="Search by name or abbreviation"
            value={text}
            onChange={(e) => {
              type(e.target.value);
              show(true);
              highlight(-1);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                show(true);
                if (rows?.length)
                  highlight(
                    e.key === "ArrowDown"
                      ? (active + 1) % rows.length
                      : active <= 0
                        ? rows.length - 1
                        : active - 1,
                  );
              }
              if (e.key === "Enter") {
                if (!open) show(true);
                else if (rows?.length) nav(school(rows[Math.max(0, active)]));
              }
            }}
          />
          <button
            className="primary"
            aria-label={open ? "Collapse universities" : "Show universities"}
            aria-expanded={open}
            onClick={() => show(!open)}
          >
            <ChevronDown />
          </button>
        </div>
        {open && (
          <div className="panel campus-menu">
            <div
              key={query + page}
              role="listbox"
              id="campuses"
              aria-label="Florida colleges and universities"
            >
              {rows?.map((x: any, i: number) => (
                <A
                  key={x.id}
                  tabIndex={-1}
                  role="option"
                  aria-selected={active === i}
                  id={"campus-" + i}
                  className="row"
                  to={school(x)}
                >
                  <b className={"badge " + x.abbr}>{x.abbr}</b>
                  <span className="grow">{x.name}</span>
                  <ChevronRight />
                </A>
              ))}
            </div>
            {!rows?.length && loading(text === query ? data : undefined)}
            {rows && (page > 0 || data.length > 12) && (
              <div className="flex justify-between p-3">
                {page > 0 && (
                  <button onClick={() => move(page - 1)}>Previous</button>
                )}
                {data.length > 12 && (
                  <button className="ml-auto" onClick={() => move(page + 1)}>
                    More universities
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
function Picker({
  table,
  id,
  name,
  label,
  sid = "",
  cid = "",
  change,
  free = false,
}: any) {
  let [open, toggle] = state(false),
    [s, set] = state(""),
    [deb, delay] = state(""),
    [page, next] = state(0);
  useEffect(() => {
    let t = setTimeout(() => {
      delay(s);
      next(0);
    }, 220);
    return () => clearTimeout(t);
  }, [s]);
  let selected = useData(
    id && !name
      ? table + "?" + (table === "schools" ? "sid" : "cid") + "=" + id
      : "",
  )?.[0];
  let rows = useData(
    open
      ? table +
          "?sid=" +
          sid +
          "&cid=" +
          cid +
          "&q=" +
          encodeURIComponent(deb) +
          "&page=" +
          page
      : "",
  );
  function choose(x?: any) {
    change(x);
    toggle(false);
    set("");
  }
  return (
    <div
      className="pick"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
        if (
          e.key === "Enter" &&
          open &&
          e.target === e.currentTarget.firstChild
        )
          e.preventDefault();
      }}
    >
      <input
        aria-label={label}
        placeholder={label + " ▾"}
        value={open ? s : name || selected?.name || ""}
        onFocus={() => toggle(true)}
        onClick={() => toggle(true)}
        onChange={(e) => {
          set(e.target.value);
          if (free) change({ name: e.target.value });
        }}
      />
      {open && (
        <div className="pop">
          <button type="button" onClick={() => choose()}>
            {label}
          </button>
          {rows?.slice(0, 12).map((x: any) => (
            <button type="button" key={x.id} onClick={() => choose(x)}>
              {x.code && x.code + " — "}
              {x.name}
              {!sid && x.abbr && " · " + x.abbr}
            </button>
          ))}
          {free && s && (
            <button type="button" onClick={() => choose({ name: s })}>
              Use “{s}”
            </button>
          )}
          {page > 0 && (
            <button type="button" onClick={() => next(page - 1)}>
              Previous
            </button>
          )}
          {rows?.length > 12 && (
            <button type="button" onClick={() => next(page + 1)}>
              More
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function Details({ cid, uid }: any) {
  const { me, act, demo } = useContext(ctx),
    { q, query, update } = useFilters(),
    x = useData(cid ? "courses?cid=" + cid : "")?.[0],
    data = useData(
      "reviews?" + query + "&cid=" + (cid || "") + "&uid=" + (uid || ""),
    ),
    own = uid && Number(uid) === me?.id;
  const st = data?.stats,
    u = data?.user;
  useEffect(() => {
    document.title =
      (x
        ? x.code + " — " + x.name + " | " + x.school
        : u?.name || "Course ratings") + " | Coursebase";
    return () => {
      document.title = "Coursebase | Florida course ratings";
    };
  }, [x, u]);
  return (
    <>
      {cid && x && (
        <>
          <A to={"/universities/" + x.sid}>{x.school}</A>
          <div className="head">
            <h1>
              {x.code} — {x.name}
            </h1>
            <A className="primary" to={"/review?sid=" + x.sid + "&cid=" + cid}>
              Write a review
            </A>
          </div>
          <p>
            {x.department} {x.credits != null && " · " + x.credits + " credits"}
          </p>
          <div className="tools">
            <Picker
              table="professors"
              label="All professors"
              cid={cid}
              name={q.professor}
              change={(p: any) => update({ pid: p?.id, professor: p?.name })}
            />
            <select
              aria-label="Semester"
              value={q.term}
              onChange={(e) => update({ term: e.target.value })}
            >
              <option value="">All semesters</option>
              {terms.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <select
              aria-label="Year"
              value={q.year}
              onChange={(e) => update({ year: e.target.value })}
            >
              <option value="">All years</option>
              {years()}
            </select>
            <Sort
              options={{
                newest: "Newest",
                oldest: "Oldest",
                az: "Professor A–Z",
                za: "Professor Z–A",
                quality: "Quality",
                difficulty: "Difficulty",
              }}
            />
          </div>
          {st && (
            <div className="summary panel">
              <div>
                <Scores x={st} />
                {st.hours != null && (
                  <p>{st.hours.toFixed(1)} hours / week outside class</p>
                )}
              </div>
              {!!st.n && (
                <div className="grow">
                  {Object.keys(criteria).map((k) => (
                    <div key={k} className="bar">
                      {criteria[k]}
                      <div>
                        <div
                          className={
                            ["w", "d"].includes(k) ? "difficulty" : "quality"
                          }
                          style={{ width: st[k] * 20 + "%" }}
                        />
                      </div>
                      {st[k].toFixed(1)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
      {u && (
        <div className="head">
          <h1>
            {avatars[u.avatar]} {u.name}
          </h1>
          {own && <A to="/edit">Edit profile</A>}
        </div>
      )}
      {own && <Suggestions />}
      <h2 className="my-5">{st?.n} reviews</h2>
      {demo && (
        <p>Demo environment · Includes fictional reviews and professors.</p>
      )}
      {data?.rows.length
        ? data.rows.slice(0, 12).map((r: any) => (
            <article key={r.id} className="panel">
              <div className="head">
                <A to={"/profile/" + r.uid}>
                  {avatars[r.avatar]} {r.name}
                </A>
                <small>{new Date(r.created * 1000).toLocaleDateString()}</small>
              </div>
              {uid && (
                <A to={"/courses/" + r.cid}>
                  {r.abbr} · {r.code} — {r.title}
                </A>
              )}
              <p>
                {r.professor || "Unknown professor"} · {r.term} {r.year}
                {r.grade && " · Grade " + r.grade}
                {r.hours != null && " · " + r.hours + " h/week"}
              </p>
              <div className="flex flex-wrap gap-4 my-4">
                {Object.keys(criteria).map((k) => (
                  <span key={k}>
                    {criteria[k]}{" "}
                    <b className={"wd".includes(k) ? "difficulty" : "quality"}>
                      {r[k]}
                    </b>
                  </span>
                ))}
              </div>
              {r.body}
              <div className="flex gap-4 mt-4 text-sm">
                {r.uid === me?.id && (
                  <A
                    to={
                      "/review?sid=" + r.sid + "&cid=" + r.cid + "&id=" + r.id
                    }
                  >
                    Edit
                  </A>
                )}
                {(r.uid === me?.id || !!me?.admin) && (
                  <button
                    className="plain"
                    onClick={() =>
                      confirm("Delete review?") && act("delete", { id: r.id })
                    }
                  >
                    Delete
                  </button>
                )}
                {me && me.id !== r.uid && (
                  <button
                    className="plain"
                    onClick={() => {
                      let reason = prompt("Why should this review be removed?");
                      if (reason) act("report", { id: r.id, reason });
                    }}
                  >
                    Report
                  </button>
                )}
              </div>
            </article>
          ))
        : loading(data?.rows)}
      <Pages rows={data?.rows} />
    </>
  );
}
function Suggestions() {
  let [offset, setOffset] = state(0),
    rows = useData("suggestions?page=" + offset);
  return rows?.length ? (
    <details>
      <summary>My course suggestions</summary>
      {rows.slice(0, 12).map((r: any) => (
        <p key={r.id}>
          {r.abbr} · {r.code} — {r.name} · {r.status}
        </p>
      ))}
      {offset > 0 && (
        <button onClick={() => setOffset(offset - 1)}>Previous</button>
      )}
      {rows.length > 12 && (
        <button onClick={() => setOffset(offset + 1)}>Next</button>
      )}
    </details>
  ) : null;
}
const years = () =>
  Array.from({ length: new Date().getFullYear() - 1899 }, (_, i) => (
    <option key={i}>{new Date().getFullYear() - i}</option>
  ));
const scales = [
  "Minimal → Extremely demanding",
  "Very easy → Extremely difficult",
  "Very boring → Highly engaging",
  "Very little value → Exceptional value",
];
function Fields({ x = {}, table }: any) {
  return (
    <>
      {["courses", "suggestions"].includes(table) && (
        <label>
          Course code
          <input name="code" defaultValue={x.code} required />
        </label>
      )}
      <label>
        {["courses", "suggestions"].includes(table) ? "Course name" : "Name"}
        <input name="name" defaultValue={x.name} required />
      </label>
      {table === "schools" && (
        <label>
          Abbreviation
          <input name="abbr" defaultValue={x.abbr} required />
        </label>
      )}
      {["courses", "suggestions"].includes(table) && (
        <>
          <label>
            Department (optional)
            <input name="department" defaultValue={x.department} />
          </label>
          <label>
            Credit hours (optional)
            <input
              name="credits"
              type="number"
              min="0"
              max="50"
              defaultValue={x.credits}
            />
          </label>
        </>
      )}
    </>
  );
}
function Form({ mode, r }: any) {
  const { me, act, busy } = useContext(ctx),
    { q } = useFilters(),
    [sid, S] = state(q.sid),
    [cid, C] = state(q.cid),
    [prof, P] = state(r?.professor || "");
  const review = mode === "review",
    suggest = mode === "suggest",
    login = mode === "login",
    reg = mode === "register",
    title = review
      ? r
        ? "Edit review"
        : "Write a review"
      : suggest
        ? "Suggest a course"
        : login
          ? "Log in"
          : reg
            ? "Create account"
            : "Edit profile";
  return (
    <form
      className="panel form"
      onSubmit={(e) => {
        e.preventDefault();
        let values = Object.fromEntries(new FormData(e.currentTarget));
        act(
          review ? "save" : mode === "edit" ? "profile" : mode,
          { ...values, sid, cid, professor: prof, id: r?.id },
          review
            ? "/courses/" + cid
            : suggest || mode === "edit"
              ? "/profile"
              : /^\/(review|profile|suggest|edit)(\?|$)/.test(q.next || "")
                ? q.next
                : "/",
        );
      }}
    >
      <h1>{title}</h1>
      {(reg || login) && (
        <>
          <label>
            Private username
            <input
              name="username"
              autoComplete="username"
              required
              pattern="[a-zA-Z0-9_.\-]{3,32}"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              autoComplete={reg ? "new-password" : "current-password"}
              type="password"
              minLength={10}
              maxLength={128}
              required
            />
          </label>
          {reg && (
            <p>Use at least 10 characters. Password recovery is unavailable.</p>
          )}
        </>
      )}
      {(reg || mode === "edit") && (
        <>
          <label>
            Public display name
            <input
              name="name"
              defaultValue={me?.name}
              required
              maxLength={40}
            />
          </label>
          <fieldset>
            <legend>Avatar</legend>
            {avatars.map((v, i) => (
              <label className="choice" key={v}>
                <input
                  type="radio"
                  name="avatar"
                  value={i}
                  defaultChecked={i === (me?.avatar || 0)}
                />
                {v}
              </label>
            ))}
          </fieldset>
        </>
      )}
      {(review || suggest) && !r && (
        <>
          University
          <Picker
            table="schools"
            label="Select university"
            id={sid}
            change={(x: any) => {
              S(x?.id);
              C("");
              P("");
            }}
          />
        </>
      )}
      {suggest && <Fields table="courses" />}
      {review && (
        <>
          {!r && (
            <>
              <div>Course</div>
              {sid ? (
                <Picker
                  key={sid}
                  table="courses"
                  label="Select course"
                  sid={sid}
                  id={cid}
                  change={(x: any) => C(x?.id)}
                />
              ) : (
                <p>Choose a university first.</p>
              )}
              <A to={"/suggest?sid=" + (sid || "")}>Suggest a missing course</A>
            </>
          )}
          Professor (search or type a new name)
          <Picker
            table="professors"
            sid={sid}
            name={prof}
            label="Unknown professor"
            free
            change={(x: any) => P(x?.name || "")}
          />
          <div className="flex gap-3">
            <label>
              Semester
              <select required name="term" defaultValue={r?.term || ""}>
                <option value="">Select</option>
                {terms.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Year
              <select name="year" defaultValue={r?.year}>
                {years()}
              </select>
            </label>
          </div>
          {Object.keys(criteria).map((k, i) => (
            <fieldset key={k}>
              <legend>{criteria[k]}</legend>
              <small>{scales[i]}</small>
              {[1, 2, 3, 4, 5].map((n) => (
                <label className="choice" key={n}>
                  <input
                    required
                    type="radio"
                    name={k}
                    value={n}
                    defaultChecked={r?.[k] === n}
                  />
                  {n}
                </label>
              ))}
            </fieldset>
          ))}
          <label>
            Written review (optional)
            <textarea name="body" defaultValue={r?.body} maxLength={3000} />
          </label>
          <label>
            Grade (optional)
            <input
              name="grade"
              defaultValue={r?.grade}
              placeholder="A, B+, P…"
            />
          </label>
          <label>
            Weekly hours outside class (optional)
            <input
              type="number"
              name="hours"
              min="0"
              max="168"
              step="0.1"
              defaultValue={r?.hours}
            />
          </label>
          <p>
            Focus on your academic experience. Avoid harassment, threats, and
            personal information.
          </p>
        </>
      )}
      <button
        disabled={busy || ((review || suggest) && !sid) || (review && !cid)}
        className="primary"
      >
        {busy
          ? "Saving…"
          : review
            ? "Save review"
            : suggest
              ? "Submit for approval"
              : mode === "edit"
                ? "Save profile"
                : title}
      </button>
      {(reg || login) && (
        <A to={(login ? "/register" : "/login") + location.search}>
          {login ? "Create an account" : "Log in"}
        </A>
      )}
    </form>
  );
}
function Admin() {
  let { q, query } = useFilters(),
    table = q.table || "suggestions",
    rows = useData(table + "?admin=1&" + query),
    { act } = useContext(ctx);
  function entry(x: any) {
    if (table === "suggestions" && x.status !== "Pending")
      return (
        <p key={x.id}>
          {x.abbr} · {x.code} — {x.name} · {x.status}
        </p>
      );
    let send = (action: string, extra = {}) =>
      act("admin", { table, id: x.id, sid: x.sid, action, ...extra });
    return (
      <details className="panel p-4 my-2" key={x.id || 0}>
        <summary>
          {x.id ? "#" + x.id : "Add new"} {x.abbr} {x.code} {x.name} {x.status}{" "}
          {x.reason} {x.blocked ? "Suspended" : ""}
        </summary>
        {table === "users" ? (
          x.admin ? (
            "Administrator"
          ) : (
            <button onClick={() => send("toggle")}>
              {x.blocked ? "Restore" : "Suspend"}
            </button>
          )
        ) : table === "reports" ? (
          <>
            <p>{x.body}</p>
            <A to={"/courses/" + x.cid}>Course</A>{" "}
            <button onClick={() => act("delete", { id: x.rid })}>
              Delete review
            </button>
            <button onClick={() => send("remove")}>Dismiss</button>
          </>
        ) : (
          <>
            <form
              className="form"
              onSubmit={(e) => {
                e.preventDefault();
                send("save", Object.fromEntries(new FormData(e.currentTarget)));
              }}
            >
              {!x.sid && table !== "schools" && (
                <label>
                  University ID
                  <input name="sid" required type="number" />
                </label>
              )}
              <Fields x={x} table={table} />
              <button>{table === "suggestions" ? "Approve" : "Save"}</button>
            </form>
            {!!x.id && (
              <>
                <button
                  onClick={() =>
                    confirm("Confirm removal?") &&
                    send(table === "suggestions" ? "reject" : "remove")
                  }
                >
                  {table === "suggestions" ? "Reject" : "Remove"}
                </button>
                {["courses", "professors", "suggestions"].includes(table) && (
                  <button
                    onClick={() => {
                      let target = prompt(
                        "Destination " +
                          (table === "professors" ? "professor" : "course") +
                          " ID",
                      );
                      if (target) send("merge", { target });
                    }}
                  >
                    Merge
                  </button>
                )}
              </>
            )}
          </>
        )}
      </details>
    );
  }
  return (
    <>
      <h1>Administration</h1>
      <div className="tools">
        {[
          "suggestions",
          "schools",
          "courses",
          "departments",
          "professors",
          "users",
          "reports",
        ].map((t) => (
          <A key={t} to={"/admin?table=" + t}>
            {t}
          </A>
        ))}
      </div>
      {!["suggestions", "reports"].includes(table) && (
        <SearchBox key={table} placeholder={"Search " + table} />
      )}
      {!["users", "suggestions", "reports"].includes(table) && entry({})}
      {rows?.length ? rows.slice(0, 12).map(entry) : loading(rows)}
      <Pages rows={rows} />
    </>
  );
}
function Page({ mode, id }: any) {
  let { me } = useContext(ctx),
    { q } = useFilters(),
    review = useData(mode === "review" && q.id ? "review?id=" + q.id : "");
  if (!mode) return <Home />;
  if (id && !/^[1-9][0-9]*$/.test(id)) return <p>Page not found.</p>;
  if (mode === "universities") return id ? <Courses sid={id} /> : <Schools />;
  if (mode === "courses") return id ? <Details cid={id} /> : <Courses />;
  if (mode === "profile" && (id || me)) return <Details uid={id || me.id} />;
  if (mode === "admin") return me?.admin ? <Admin /> : <p>Access denied</p>;
  if (!me && !["login", "register"].includes(mode)) return <Gate />;
  if (!["review", "login", "register", "edit", "suggest"].includes(mode))
    return <p>Page not found.</p>;
  if (mode === "review" && q.id && !review)
    return review === null ? <p>Review unavailable.</p> : loading(review);
  return <Form mode={mode} r={review} />;
}
function Gate() {
  let nav = useNavigate();
  useEffect(
    () =>
      void nav(
        "/login?next=" +
          encodeURIComponent(location.pathname + location.search),
        { replace: true },
      ),
    [],
  );
  return null;
}
function App() {
  const loc = useLocation(),
    nav = useNavigate(),
    [, mode, id] = loc.pathname.split("/"),
    [session, set] = state<any>(),
    [version, refresh] = state(0),
    [msg, tell] = state(""),
    [busy, wait] = state(false),
    [open, toggle] = state(false);
  let me = session?.me;
  useEffect(() => {
    api("me")
      .then(set)
      .catch(() => tell("Cannot connect. Refresh to retry."));
  }, []);
  useEffect(() => {
    toggle(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  async function act(route: string, data: any, dest?: string) {
    if (busy) return;
    wait(true);
    tell("");
    try {
      await api(route, data);
      set(await api("me"));
      refresh((v) => v + 1);
      if (dest) nav(dest);
      tell(
        route === "suggest"
          ? "Pending administrator approval"
          : route === "report"
            ? "Reported for moderation"
            : dest
              ? ""
              : "Changes saved",
      );
    } catch (e: any) {
      tell(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <ctx.Provider value={{ me, version, act, busy, demo: session?.demo }}>
      <header>
        <div className="wrap flex items-center gap-7">
          <A className="logo" to="/">
            <Layers />
            Coursebase
          </A>
          <nav className={open ? "open" : ""}>
            <A className={!mode ? "active" : ""} to="/">
              Home
            </A>
            <A className={mode === "courses" ? "active" : ""} to="/courses">
              Courses
            </A>
            <A
              className={mode === "universities" ? "active" : ""}
              to="/universities"
            >
              Universities
            </A>
            <A to="/profile">Profile</A>
            {!me && (
              <A className="mobile" to="/login">
                Log in
              </A>
            )}
            {!!me?.admin && <A to="/admin">Admin</A>}
          </nav>
          <div className="grow" />
          {me ? (
            <button className="plain" onClick={() => act("logout", {}, "/")}>
              Log out
            </button>
          ) : (
            <A className="login" to="/login">
              Log in
            </A>
          )}
          <A className="primary" to="/review">
            <Plus />
            Write a review
          </A>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => toggle(!open)}
          >
            <Menu />
          </button>
        </div>
      </header>
      {msg && (
        <button role="alert" className="toast" onClick={() => tell("")}>
          {msg} ×
        </button>
      )}
      <main className={"wrap " + (mode ? "inner" : "")}>
        {session ? (
          <Page key={loc.pathname + qKey(loc.search)} mode={mode} id={id} />
        ) : (
          loading(undefined)
        )}
      </main>
      <footer className="wrap">
        {session?.demo &&
          "Demo data · Fictional courses, professors and reviews. "}
        Enrollment is not verified. <A to="/courses">Browse courses</A>
      </footer>
    </ctx.Provider>
  );
}
function qKey(s: string) {
  return new URLSearchParams(s).get("table") || "";
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
