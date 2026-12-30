# Coursebase

A Florida college course directory and review app. Students can search courses, inspect separate difficulty and quality ratings, filter by professor and term, submit reviews, and propose courses. Profiles and reviews are public. Student identity and enrollment are unverified.

## Start locally with Florida courses

For the [112,430-course snapshot and coverage notes](catalog/README.md), use Node 24 in the project directory.

```sh
npm ci
npm run catalog
npm run dev:catalog
```

The import creates a separate local D1 store with all 25 schools and no demo data. On subsequent launches use only `npm run dev:catalog`. Register a new local account. For this store add `--persist-to .wrangler/catalog` to local administration commands. For remote catalog setup see the [catalog import guide](catalog/README.md).

## Optional demo with fictional ratings

Use Node 24 and npm 11. From this directory on a fresh checkout run

```sh
npm ci
npm run migrate
npm run seed
npm run dev
```

Open the URL printed by Vite (normally http://localhost:5173). After the first demo setup use `npm run dev` on subsequent starts. The Cloudflare Vite plugin runs the Worker with local D1 in ignored `.wrangler/state`. Use the same origin for UI and API. Keep the dev server private.

The **optional one-time seed** assumes a new empty database. It generates ignored seed.sql with 25 schools, 100 example courses, fictional faculty, disabled sample accounts and reviews. Look for the demo notice on course pages and in the footer. These examples do not represent official catalogs or actual student evaluations. Never run seed.sql against a real database. The separate schools.sql file contains institution names and abbreviations only. Review them before use.

## Application map

- React, TypeScript, React Router, Tailwind and Inter in main.tsx and style.css. Routes include /, /universities, /universities/:id/:abbr, /courses, /courses/:id/:code, /review, /suggest, /profile/:id, /edit, /login, /register and /admin. Numeric IDs remain stable through renames. Search, filters, sorting and paging use query parameters. A page displays 12 records with a thirteenth for next-page detection.
- Hono serves same-origin /api/* requests from worker.ts. Drizzle ORM runs bound SQL against D1. Native prepared D1 batches keep linked writes atomic. SQL migrations are the schema source of truth. Static assets use SPA fallback for direct links. Public pages set client-side titles. Social crawlers without JavaScript receive generic metadata.
- migrations/0001.sql links schools to departments and courses. Institutions have a state field defaulting to FL. Unique school/code pairs and normalized school/professor keys allow reuse across campuses. Teaching links courses and professors. Reviews reference a user, course and optional teaching pair. A unique expression index treats unknown professors consistently within a term and year. Suggestions record submitter and status. Reports reference a reviewer’s post and reporter. Sessions and rate counters expire independently.
- Averages are calculated on read. Difficulty averages workload and conceptual difficulty. Quality averages engagement and learning value. Each uses unrounded values and displays one decimal. No overall blended score. Empty courses are unrated. Weekly hours appear after two nonempty estimates. Professor and term filters affect both the list and the summary.
- For verified catalog data, stage records by institution and source version. Normalize codes to uppercase without whitespace, resolve departments within each school, validate credits, review collisions, then import with bound statements keyed by school and code. Preserve existing course IDs to retain reviews. No automated catalog ingestion is enabled.

## Security and moderation

No environment variables or application secrets are needed locally. DB is the required D1 binding. Production uses Cloudflare-managed bindings. For any future secret use `npx wrangler secret put NAME` and ignored .dev.vars locally. Keep deployment credentials in Workers Builds or a protected CI secret store. Never put secrets in VITE_ variables, configuration, logs or Git.

Passwords use Web Crypto PBKDF2-SHA256 with a unique random salt and 600,000 iterations. D1 stores only digests of random session tokens. Cookies are HTTP-only, SameSite=Lax, secure on HTTPS and expire after seven days. Logout invalidates the session. Writes require same-origin JSON, server validation and authorization. Rate counters allow ten attempts per minute for combined login/registration per IP and per user for each review write, report or suggestion category. Shared campus IPs can encounter this limit. No password recovery is available.

### Bootstrap an administrator

Register your own account, open your profile and verify its numeric ID against your private username using an authenticated D1 console. For local development, replace 41 and owner below with your own values. Confirm the lookup matches the account you just created before running the update.

```sh
npx wrangler d1 execute DB --local --command "SELECT id,username FROM users WHERE username='owner'"
npx wrangler d1 execute DB --local --command "UPDATE users SET admin=1 WHERE id=41 AND username='owner' AND blocked=0"
```

For the approved hosted environment use the corresponding database and replace --local with --remote. Refresh and open /admin. There is no public elevation endpoint. Only trusted D1 operators should grant or revoke roles. Set admin=0 to revoke.

Use the IDs shown in the dashboard to add departments or courses and to merge into another record at the same school. Resolve conflicting reviews first if the unique index blocks a merge. Merging a pending suggestion records its destination without creating another course. Linked records resist deletion. Suspending an account revokes sessions. Reported reviews can be removed or reports dismissed. Reviews should focus on coursework and avoid threats, harassment or personal information.

## Verification

```sh
npm test
npx playwright install chromium
npm run test:browser
npx wrangler deploy --dry-run
```

The build type-checks and bundles the Worker and assets. test.mjs runs the built Worker in Miniflare with a disposable, independently persisted D1 database, including a restart. It checks access control, cookies, authentication, validation, suggestions, duplicates, filtering, sorting, aggregates, moderation and merges. The optional browser suite uses the same isolated Worker and production assets in Chromium at 375, 768 and 1366 pixels. Set CHROMIUM to an installed executable to skip the browser download. The final command validates packaging locally. It does not publish.

## Cloudflare and GitHub

**Only proceed with remote changes after approval.** The supplied UUID is a placeholder. Local testing does not need Cloudflare access.

1. Create a Cloudflare account, enable Workers and choose a workers.dev subdomain. Use `npx wrangler login` and verify the account with `npx wrangler whoami`.
2. Run `npx wrangler d1 create coursebase`. Replace database_id in wrangler.jsonc with the returned UUID. Preserve binding DB and the matching database_name. Rebuild after configuration changes.
3. Apply `npx wrangler d1 migrations apply DB --remote`. Optionally initialize the reviewed institution directory with `npx wrangler d1 execute DB --remote --file=schools.sql`. Keep production free of demonstration records. Back up before subsequent migrations.
4. Run `npm test`, inspect `npx wrangler deploy --dry-run`, then use `npm run deploy` only when approved. Wrangler uses the Vite-generated configuration and dist/client assets. Check direct course URLs, registration, logout, moderation and D1 persistence on HTTPS. Bootstrap the administrator as above. For a separate hosted trial, use an independent checkout with a distinct Worker name, D1 database and UUID. Keep trial builds isolated from production.
5. Create a private GitHub repository. From the project root set the branch with `git branch -M main`, add the GitHub remote with `git remote add origin <repository-url>` and push with `git push -u origin main`. Commit the lockfile and reviewed binding configuration. Exclude local state and secrets.
6. Under Workers & Pages, connect the Worker to GitHub Builds. Select that repository, project root, main as production branch and Node 24. Set build command `npm test` and deploy command `npx wrangler deploy`. Protect main with required reviews. Apply backward-compatible D1 migrations before merging code that needs them. Disable nonproduction deployments unless separately bound to a test database. Connecting automatic deployment can trigger a release.
7. To add a domain later, bring the zone to Cloudflare, then use the Worker's Settings → Domains & Routes → Add → Custom Domain. Check TLS and cookie behavior on the new origin. Users must log in again there.

## Launch checks and limits

No live Cloudflare or GitHub deployment has been performed. Measure authentication CPU, D1 rows read, writes and latency against current plan limits before inviting students. Cryptographic work and live directory aggregates may outgrow the free tier. The MVP uses substring search and offset pagination. For larger catalogs consider indexed search, cached summaries with write-time invalidation and cursor paging. Review abuse controls, privacy, retention and moderation staffing before a public rollout. Similar faculty names can require manual review. State-aware routing, scheduled imports, planning and side-by-side comparison are future work.
