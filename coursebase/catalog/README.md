# Florida catalog snapshot

Downloaded December 30, 2026. Each JSON line contains school abbreviation, normalized code, source title, subject or discipline, fixed integer credits if available, and source key.

|School|Reviewable codes|Source|
|---|---:|---|
|University of Florida|11,688|SCNS|
|Florida State University|9,504|SCNS|
|University of Central Florida|14,811|SCNS|
|University of South Florida|7,019|SCNS|
|Florida International University|8,854|SCNS|
|Florida Atlantic University|5,108|SCNS|
|University of North Florida|3,512|SCNS|
|Florida Gulf Coast University|2,671|SCNS|
|Florida A&M University|5,002|SCNS|
|Florida Polytechnic University|823|SCNS|
|New College of Florida|1,405|NCF, SCNS|
|University of West Florida|3,205|SCNS|
|University of Miami|9,836|UM|
|Florida Institute of Technology|1,626|FIT|
|Nova Southeastern University|9,156|NSU, SCNS|
|Rollins College|2,387|RC|
|University of Tampa|2,091|UT|
|Miami Dade College|2,644|SCNS|
|Valencia College|1,421|SCNS|
|Santa Fe College|1,570|SCNS|
|Broward College|1,956|SCNS|
|Tallahassee State College|1,015|SCNS|
|Hillsborough Community College|1,489|SCNS|
|St. Petersburg College|1,720|SCNS|
|Eckerd College|1,917|EC|
|**Total**|**112,430**||

## Scope and sources

This is a dated inventory for rating courses, not a live schedule, seat listing or guarantee of completeness. A course may be inactive locally even when listed by the state. Future-effective records can be present. Compare against the registrar before enrolling. The source key in each record identifies the published source for its title.

- **SCNS** · [Florida Department of Education Statewide Course Numbering System](https://flscns.fldoe.org/) → Download → FlatFile Download. Used the [fixed-width specification](https://flscns.fldoe.org/Downloads/File_Format_for_SCNS_Flat_File.doc) and [institution and discipline dictionary](https://flscns.fldoe.org/Downloads/Data_Dictionary_for_Flat_File.doc). Kept A (active) institution records. Excluded pending and discontinued rows. Used the institution title, prefix, four digits and lab suffix. Institution numbers in the table order above are 101, 85, 23, 22, 17, 75, 9, 64, 13, 137, 147, 82, —, —, 162, —, —, 37, 49, 52, 26, 98, 102, 51, —. The website abbreviation HCC corresponds to Hillsborough College, formerly Hillsborough Community College.
- **NCF** · [New College course search](https://catalog.ncf.edu/course-search/) for 2026–27, supplemented by SCNS.
- **UM** · [University of Miami Academic Bulletin](https://bulletin.miami.edu/courses-az/) 2026–27. Parsed subject pages. The linked CST page returned 404. Courses absent from the subject index may be missing.
- **FIT** · [Florida Tech schedule](https://apps.fit.edu/schedule/main-campus) for summer and fall 2026 and spring 2027, including online and education center listings. Schedule-based coverage only. Courses outside these terms may be missing. Titles may be abbreviated.
- **NSU** · [Nova Southeastern University public course catalog](https://ssb.nova.edu/pls/PROD/bwckctlg.p_disp_dyn_ctlg), Fall 2026, across 384 subject options, supplemented by SCNS. This inventory includes graduate courses.
- **RC** · [Rollins Registrar](https://www.rollins.edu/registrar/) and [public Banner course catalog](https://registrationoci.rollins.edu/StudentRegistrationSsb/ssb/term/termSelection?mode=catalog) for fall 2026 through summer 2027, supplemented with 2026–27 schedule records including Crummer. Courses outside these listings may be missing.
- **UT** · [University of Tampa course descriptions](https://ut.smartcatalogiq.com/en/current/catalog/course-descriptions/), 2026–27. Excluded narrative degree requirements.
- **EC** · [Eckerd College courses](https://catalog.eckerd.edu/courses), 2026–27 active catalog CSV.

## Import rules

One review target per school and normalized code. Titles can differ across honors sections, terms and special topics. The regular SCNS title takes precedence over an honors variant when both share a code. A direct institutional catalog takes precedence over SCNS for matching codes. Multiple sections with the same code share ratings. Common placeholder, transfer-only, test and administrative records were filtered heuristically. Some may remain. Subject labels use disciplines or prefixes when an official department was unavailable. Credits are optional. Variable or fractional credits may be blank. Source text, including capitalization, abbreviations and occasional registrar errors, is largely preserved.

The checked-in data contains course identifiers and metadata only. It does not import instructor names, rosters, descriptions or ratings. It does not update itself. Before publishing, review coverage and reuse terms with each source. For future updates, validate a new snapshot against the existing one. Add new codes, review title changes manually and retain course IDs and reviews. The importer skips existing codes and does not delete retired courses.

## Local setup

Use Node 24. Run `npm ci`, then `npm run catalog`, then `npm run dev:catalog`. Use the URL printed by Vite. These commands use .wrangler/catalog separately from .wrangler/state. A new catalog database starts without accounts and reviews. Register locally. When following the main README's local admin instructions, append `--persist-to .wrangler/catalog` to both Wrangler commands. Do not run the demo seed in this database.

## Approved production setup only

Use a clean D1 database. Configure the DB binding and apply migrations as documented in the project README. Run `npm run catalog:sql` locally with Node 24. It validates the snapshot in memory and creates an ignored catalog.generated.sql file. Inspect it before running `npx wrangler d1 execute DB --remote --file=catalog.generated.sql` with approval. It includes the schools. Check the returned counts against this table, for example with `SELECT s.abbr, COUNT(c.id) FROM schools s LEFT JOIN courses c ON c.sid=s.id GROUP BY s.id ORDER BY s.abbr`. Confirm D1 write quotas first, including writes to indexes. A bulk import may exceed daily free allowances. Never mix demo seed data into production.
