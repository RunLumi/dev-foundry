# Progress — the README links every browser tool (2027-01-02)

- The repository is public and said "62 browser tools" without linking one: a visitor had to clone and build to try anything. `README.md` now links the site, the workflows and all 62 tools, grouped by category. No page, engine or build output changes.
- The list is generated from the registry (`npm run readme:tools`); `tests/readme.test.mjs` fails when a tool is missing, an address is not published or the list is out of date.
- Why: the repository is the one place this project controls outside its own site. Whether the links bring anyone is not known yet.
- Also fixed: the test "a long chain of Compose services fits a small call stack" failed on Windows, because it passed the file on the command line. The file now goes in on standard input; input, stack size and assertion are unchanged.
- Results on Node 26.15.1 (CI uses 22): 711/711 tests, build and static checks passed; the 64 linked addresses answered 200. Playwright was not run: no page changes.
- Next: on 2027-02-02 read Google Analytics for visits that start on a single tool page.

# Progress — the JSON Schema validator explains every error and checks YAML (2027-01-02)

- `/dev-tools/json-schema-validator/` is now titled "JSON Schema Validator for JSON & YAML". It lists every error of the data with its line, the schema line of the rule, a plain explanation and a fix. It also finds mistakes in the schema and warns about what validators silently ignore. The address is unchanged.
- Fix of an existing tool under the M1 freeze, not a new tool. Reason: it stopped at the first error, ignored `$schema` (a draft-07 schema was read as 2020-12), accepted misspelled types and keywords without a word, took no YAML and showed the library's raw output. Google completes "json schema validator", "json schema validator online" and "yaml schema validator" in ten ways each, among them "yaml json schema validator online" (read 2027-01-02; no volumes). Other validators were not opened or compared.
- `src/schema-read.mjs` finds the draft, checks the schema and resolves references inside it; `@cfworker/json-schema` still decides what fits; `src/schema-explain.mjs` turns its flat list into one finding for each mistake. `src/json-read.mjs` and `src/yaml-check.mjs` now give each value its place in the text.
- Independent expected values: `tests/fixtures/schema-python.json` (jsonschema 4.26.0) and `schema-ajv.json` (Ajv 8.20.0) record messages and verdicts of two other validators. Ajv is not a dependency here.
- Random comparison, not in the repository: the verdicts on 152,000 random pairs of schema and data, over all five drafts, were compared with both programs. Python differs in 66: 64 times because it does not take 0.3 for a multiple of 0.1, twice with `unevaluatedProperties` in 2019-09. Ajv differs in 565: 516 times because it applies keywords next to `$ref` in draft-07, 36 times by the same 0.3, 13 times where Python agrees with this tool. Of 2,000 schemas with one random damage about 98% are refused or accepted as the official rules say; the rest are mostly wrong values next to `$ref`.
- CLI and MCP: same tool name, `schema` and `data` as before, now also as YAML text; new optional `draft`. **The result changed:** `errors` is a count and the list is `findings`; new are `schemaValid`, `draft`, `draftFrom`, `documents`, `unchecked`, `complete` and `warnings`. A reference to another file is a warning and counts in `unchecked` instead of stopping the tool. The CLI exits 2 when the data does not fit and 3 when a part was not checked.
- Also fixed: "Maximum call stack size exceeded" in the Docker Compose tool for a long `depends_on` chain. It was the cause of the random failure of `tests/compose.test.mjs` "large files are answered quickly" on Node 22.14, noted on 2026-12-25 and seen again today.
- Known limits: other files are never loaded; `$dynamicRef` and `$recursiveRef` are followed like `$ref`, with a warning when a schema holds several resources; whatever depends on a part that is not loaded is left out and counted in `unchecked`; whole numbers over 15 digits are compared rounded, with a warning; a union that refers to itself on about 14 nested levels grows too large and is refused with that reason; `uniqueItems` on tens of thousands of objects exceeds the time limit; in draft-07 and older, wrong values of keywords next to `$ref` are not reported.
- Results: 706/706 unit tests on Node 24.22.2 and 22.14.0, build and static checks passed, Chromium 116/116. A separate model review found twelve points, seven of them serious (entries with a wrong value were also called forbidden, errors were invented from parts that are not loaded, the draft was guessed from names of entries). All are fixed with tests; the fixes were not reviewed again, but one crash in them was found by repeating the random comparison. Seen at 375 and 1440 px, tested at 320 and 1280 px. Not checked: Safari, Firefox, a screen reader.
- Next: read Google Analytics users on this page (owner access needed).

# Progress — the YAML converter is a validator (2027-01-02)

- `/dev-tools/json-yaml-converter/` is now titled "YAML Validator & YAML to JSON Converter". It takes YAML or JSON, lists each error with its line, a plain explanation and a fix, warns about valid values that mean something else, and gives the other format or a tidy YAML copy with its comments. The address is unchanged.
- Fix of an existing tool under the M1 freeze, not a new tool. Reason: the visitor had to type the words `yaml-to-json` into a text field, and an error was one line of parser text without a line number. Google completes "yaml validator", "yaml validator online", "yaml to json" and "json to yaml" in ten ways each (read 2027-01-02; no volumes). Other validators were seen in search results only; none was opened or compared.
- `src/yaml-check.mjs` reads YAML 1.2 with the `yaml` package, adds merge keys, and finds what the parser lets through: undefined anchors, unfilled templates, repeated keys, comments that swallow a value, invisible spaces. `src/yaml-11.mjs` holds the rules by which PyYAML reads an unquoted word. `src/json-read.mjs` is a strict JSON reader that says where and why a text is not JSON. `src/yaml-tree.mjs` writes both formats and keeps every digit and the order of keys.
- Independent expected values: `tests/fixtures/yaml-pyyaml.py` and `yaml-psych.rb` record what PyYAML 6.0.3 and Ruby's Psych 5.3.1 say about the files of `yaml-cases.mjs`. The error messages in the guide are held to those records.
- Random comparisons, not in the repository: YAML written for 8,000 random JSON values was read back by PyYAML with the same data every time, and by Psych in all but 11 (Psych merges even a quoted `<<` key); 3,000 files written by PyYAML in different styles gave the same JSON; 14,493 random words were read as PyYAML reads them. They found one fault, fixed: `1e-7` is text for PyYAML and is now written `1.0e-7`. Of 6,000 damaged files about 96% get PyYAML's verdict; the rest differ where PyYAML is more lenient or stricter than YAML 1.2, such as quoted text that continues without indentation.
- CLI and MCP: same tool name and arguments; `direction` is now optional and has the new values `auto` and `tidy-yaml`. New result fields `valid`, `format`, `documents`, `errors`, `warnings` and `findings`; `json` and `yaml` stay. **An invalid file is now a result with `valid: false` instead of a tool error, and the CLI exits 2.** Merge keys are applied; before, `<<` stayed in the JSON as a key.
- Known limits: no check against the schema of a program such as Kubernetes; after a syntax error the rest of that document waits; JSON lines are not read; dates give no warning, although PyYAML turns them into date objects; tags are dropped from the JSON.
- Results on Node 24.22.2: 663/663 unit tests, 604/604 core, build and static checks passed, Chromium 113/113. A separate model review found ten points, all fixed with tests; the fixes were not reviewed again. Checked at 320 and 1280 px. Not checked: Safari, Firefox, a screen reader.
- Next: read Google Analytics users on this page (owner access needed).

# Progress — UTF-8 JSON limits (2027-01-01)

Local changes on a40f3ecb5f03c1f66834c12caf05ae17a5804685. JSON Diff, Patch and Pointer now enforce 1,000,000 UTF-8 bytes on raw input and serialized values, including intermediate patch results. No change to the MCP allowlist.

- Both new boundary tests failed before the fix. All 12 passed with `node --test tests/data-workbench.test.mjs` after it.
- Windows, Node 26.15.1, `npm ci --ignore-scripts --no-audit --no-fund`. The local CLI, MCP stdio and built Edge page rejected copy 19 of 19 when duplicating a 17,000-character three-byte string. The browser sample succeeded.
- `npm run build` and `npm run check:static` passed. `npm test` passed 614/615. The IndexNow workflow matcher expects LF and this checkout has CRLF. All nine IndexNow tests passed separately using the unmodified Git blobs.
- 2027-01-02, merged with main at e64a68e: 713/713 tests, build and static checks passed on Windows in a checkout with LF endings. Playwright was not run locally.
- Next, verify the full suite in CI and check the workflow matcher on Windows. No production or cross-browser verification.

# Progress — visits are counted again, and shared links show a picture (2026-12-25)

- Fault: the Content Security Policy of `/dev-tools/` allowed two Google Analytics hosts. Google also sends visits to `analytics.google.com`, chosen per visitor. Seen on the live SQLite page on 2026-12-25 from Vietnam: the `page_view` was refused there, and again at the fallback `www.google.com/g/collect`, so that visit was never counted. **Numbers for `/dev-tools/` before this release are too low by an unknown share**; do not compare them with later ones.
- Fix: `scripts/headers.mjs` holds the one policy that the build deploys and the local server sends (they were two copies). It allows `*.google-analytics.com`, `analytics.google.com` and `*.analytics.google.com`. Google's advertising hosts stay blocked, and what is sent is unchanged: page address without query or fragment, no tool input.
- `e2e/visits.spec.mjs` opens the built page under its real address with the deployed header and a stand-in for Google's script. It failed before the fix.
- Every page people can find has a preview picture for chat apps and social sites (`/dev-tools/og/<page>.png`, 1200 x 630). `scripts/preview.mjs` draws it during the build from the page's title and description, so there is nothing to refresh by hand. Text that does not fit, or a character the font lacks, stops the build. The pictures are not in the offline pack.
- New build-only packages: `fontkit` 2.0.4 (text as outlines) and `sharp` 0.35.5 (already installed through Wrangler). Visitors download neither.
- Next: read Google Analytics users for `/dev-tools/` from this release on (owner access needed).

# Progress — the CIDR page finds overlaps and free space (2026-12-25)

- `/dev-tools/cidr-calculator/` is now titled "Subnet Calculator: CIDR Overlap & Free Space". Besides one network, a visitor can paste the ranges already in use and see which overlap (with both lines), what is still free, and where new subnets fit, given as a size or a number of hosts, by the usual rule or the rules of AWS, Azure, Google Cloud or Oracle Cloud. It also takes IPv6, masks and "first - last" ranges. The address is unchanged.
- Fix of an existing tool under the M1 freeze, not a new tool. Reason: the page took one IPv4 block only. Google completes "subnet calculator", "cidr calculator", "cidr overlap", "ip range to cidr" and "ipv6 subnet calculator" in ten ways each (read 2026-12-25; no volumes). Search extracts of eight other calculators were read, none was used: most start from an empty block that is split and joined. This page starts from what is already in use.
- Reading (`readRanges` in `src/cidr.mjs`): plain lists, Terraform (not its variables), JSON, `ip route`, `netstat -rn`, `route print`, netmasks and wildcards. Whatever is left out is said in the warnings. Hosts and gateways inside their own subnet do not count as overlaps.
- Rules of the providers were read in their documentation on 2026-12-25; the links are on the page. They cover the size of one IPv4 subnet only.
- Independent expected values: `tests/fixtures/cidr-python.py` writes `cidr-python.json` with Python's `ipaddress` (100 networks, 40 plans, 40 address ranges). Placement is compared with a search of every position in 400 small networks.
- CLI and MCP: same tool name; `cidr` stays the only required argument and earlier fields keep their names. New optional arguments `provider`, `used` and `needed`. `cidr` may be empty when only ranges are compared. IPv6 amounts are text, because they exceed exact numbers.
- A separate model review read the reader twice and found eleven and ten points, most of them pasted ranges that were dropped or shrunk without a word. They are fixed, most with tests, and whatever is not certain is now a warning. The last fixes were not reviewed again.
- Also fixed on every tool page: "Reset example" did nothing, because the button's id hid `form.reset()`.
- Limits: 2,000 ranges, 500 new subnets, 2,000 free blocks in the list. The commands for AWS, Azure, Google Cloud and Docker on the page were not run against real accounts.
- Node 22.14 fails `tests/compose.test.mjs` "large files are answered quickly" with a stack overflow, also on main before this change; 24.22.2 passes.
- Next: read Google Analytics users on this page (owner access needed).

# Progress — the SQL page opens SQLite files (2026-12-25)

- `/dev-tools/sql-playground/` is now titled "SQLite Viewer: Open a .db File Online". A visitor opens a `.db` file of up to 300 MB, browses, sorts and searches its tables, sees a row in full (with pictures), runs SQL, stops a query that never ends, and saves CSV or one complete `.db`. The form for SQL without a file stays below. The address is unchanged.
- Fix of an existing tool under the M1 freeze, not a new tool. Reason: Google completes "sqlite viewer" in ten ways, among them "sqlite viewer online" and "sqlite viewer web app" (read 2026-12-25; no volumes), and the page could not open a file. Other viewers were seen in search results only; none was opened or compared.
- Write-ahead log: SQLite opens `app.db` without its `app.db-wal` and shows older rows without an error. The page says when that file is missing, and `mergeWal` in `src/sqlite-file.mjs` applies the finished transactions of a log chosen with the database. Tests compare the result with files written by Node's own SQLite, at page sizes 512, 4096 and 65536, with shrinking databases, cut and damaged logs.
- Integers above 2^53 stay exact. The CSV of a query holds the rows of that run; the statement is not run again.
- Privacy: the file stays in `src/sqlite-worker.mjs` on the device, and only a copy in memory is changed.
- CLI and MCP: the tool keeps its name, arguments and results. Opening files is browser only: a path argument would let an agent read any file, and the `sqlite3` command does that job. Agents see their own title and description, which say so.
- Known limits: no encrypted files, fts5 or rtree; search ignores case only for A to Z; a query result over about 200 MB cannot be saved as CSV.
- Measured in Node on a Mac: a 221 MB database with a 115 MB log merged in 0.1 s, a page of rows took 14 ms, a search through 1.4 million rows 1.4 s. In Chromium a 152 MB file opened in 0.2 s.
- Results on Node 24.22.2: 579/579 unit tests, 526/526 core, build and static checks passed, Chromium 103/103. A separate model review found nine points; all are fixed, and the fixes were not reviewed again. Not checked: Safari, Firefox, a screen reader, files taken from a phone.
- Next: read Google Analytics users on this page (owner access needed).

# Progress — the Compose page is a validator (2026-12-25)

- `/dev-tools/docker-compose-visualizer/` is now titled "Docker Compose Validator: Check Your YAML". It takes a Compose file as YAML or JSON and lists its errors with the line, what to change and the words Docker Compose uses. It also warns about files that Compose accepts but that fail later, lists variables without a default, and shows the start order. Static text explains 13 messages and gives a correct file to start from. The address is unchanged.
- Fix of an existing tool under the M1 freeze, not a new tool. Reason: the page accepted only a JSON version of a Compose file, which few people have. Google completes "docker compose validator", "docker compose lint" and "services must be a mapping" in ten ways each (read 2026-12-25; no volumes).
- Rules: the schema of compose-go v2.17.0, the version inside Docker Compose 5.8.1 (`src/compose-schema.mjs`, Apache-2.0, license in `src/compose-spec-LICENSE.txt`), and its consistency checks, rewritten in `src/compose-rules.mjs`. `src/compose-read.mjs` reads YAML with anchors, merge keys and variables, and keeps line numbers.
- Check against the real program: `docker compose config -q` 5.8.1 on a GitHub runner. The 244 files in `tests/fixtures/compose-cases.mjs` get the same verdict, except four that depend on an unset variable; the answers are in `tests/fixtures/compose-docker.json`. Of 39 files from docker/awesome-compose, 38 agree (the other needs a variable). Of 6,200 randomly damaged files (three seeds), 6,182 agree, and none that Docker accepts is called wrong. The 18 others are files that Docker refuses and the checker does not: an unset variable, a fault in a second YAML document, or an empty secret name. The random files are not in the repository.
- Known limits: only the first of several YAML documents; no `.env`, included files or files named in `extends`; text with an unset variable is not checked.
- CLI and MCP: same tool name and argument; the argument now also takes YAML. New result fields `valid`, `errors`, `warnings`, `findings`, `startOrder` and `variables`; `services` keeps its earlier fields. **The CLI now exits 2 when the file has errors.** The report leaves out environment values and variable defaults.
- To move to a newer Compose: replace the schema, run the cases through that version, and update both fixtures and `composeVersion` together.
- Results on Node 24.22.2: 561/561 unit tests, 508/508 core, build and static checks passed, Chromium 97/97. A separate model review found twelve points; all are fixed and most were confirmed with the real Docker Compose first. The fixes were not reviewed again. Not checked: Safari, Firefox, a screen reader, starting containers.
- Next: read Google Analytics users on this page (owner access needed).

# Progress — the memory calculator knows models and computers (2026-12-25)

- `/dev-tools/local-llm-hardware/` is now titled "Can I Run This LLM? VRAM Calculator". A visitor chooses a computer or graphics card and sees which of 23 open models fit, which published file to download and how long a context it leaves room for. Before, the page asked for layers, KV heads and head dimension; that form stays for other models. Two static tables answer the same without JavaScript.
- Fix of an existing tool under the M1 freeze, not a new tool. Reason: Google completes "llm vram calculator" and "can i run llm" in ten ways each (read 2026-12-25; no volumes). Two competitor pages were read (Flavio Copes, Sebastian Raschka): both multiply parameters by bits, and neither page states which published file is the best that fits or the longest context. A third (InventiveHQ) refused the request.
- Data (`src/llm-models.mjs`): file sizes and architecture come from the GGUF headers and file lists on Hugging Face, with the revision of each repository. No weights were downloaded.
- Check against llama.cpp 0.7.0 (build 11669): its `llama-fit-params` read the real headers and reported the context memory of 22 models at 8K and 40K tokens; the engine agrees within 1 MiB, also with an 8-bit cache for 21 of them. Working buffers were read on the GPU backend of an Apple M4 for eight models; the engine uses a line just above the highest. Qwen4 needs a newer llama.cpp and is sized from its source; the page says so.
- CLI and MCP: `local-llm-hardware` takes an optional `model`. Only `context` and `available` are required in the schema now; the numeric form still needs every number and names a missing one. Optional MCP arguments are checked by type.
- Links to an answer keep the choices after `#`, which browsers do not send to a server. They hold only entries of the public lists.
- To refresh the data: read the new file sizes and headers, then update the revision, the date and the measured values in `tests/llm-fit.test.mjs` together.
- Results on Node 24.22.2: 302/302 unit tests, 249/249 core, build and static checks passed, Chromium 94/94. A separate model review found nine points; all are fixed, and the fixes were not reviewed again. Not checked: a model actually running, NVIDIA or AMD cards, Macs other than one M4 with 16 GB, Safari, Firefox, a screen reader.
- Next: read Google Analytics users on this page (owner access needed).

# Progress — the HAR page is a viewer (2026-12-25)

- `/dev-tools/har-analyzer/` is now titled "HAR File Viewer & Analyzer". It opens files up to 100 MB (before: 1 MB, less than many real captures), lists every request with a waterfall, filters and sorts them, shows one request in detail, and saves a cleaned copy to share. Static text explains how to save, read and share a HAR file.
- Fix of an existing tool under the M1 freeze, not a new tool. Reason: Google completes "har file viewer", "har file analyzer", "har viewer" and "open har file" in ten ways each (read 2026-12-25; no volumes), while the page refused files over 1 MB and never showed which request a row was about.
- Privacy: the file stays in `src/har-worker.mjs`, a worker on the device. Values are hidden until the visitor asks. The cleaned copy (`src/har-file.mjs`) is built from a list of kept fields, so unknown fields are left out. It keeps host names, readable path parts, header names and the browser version, and the page says so.
- CLI and MCP: the JSON report of `har-analyzer` is unchanged (1 MB, 5,000 entries, no paths). The viewer and the cleaned copy are browser only: their output holds paths, and a capture would have to pass through an agent first. The network skill now points to the page.
- Known limit of the cleaned copy: a path part stays if it reads like words or short numbers. Of 50,000 random tokens each, 0.04% of 16 bytes and none of 24 or 32 bytes stayed; tokens of 6 to 9 bytes stay in 4 to 9% of cases.
- Results on Node 24.22.2: 292/292 unit tests, 239/239 core, build and static checks passed, Chromium 92/92. A 98 MB file opened in 0.3 s on a Mac. The example also opened and was cleaned in WebKit 26. Not checked: Firefox, Safari itself, a screen reader, files written by Firefox or Safari.
- Next: read Google Analytics users on this page (owner access needed).

# Progress — the API comparison reads Swagger 2.0 (2026-12-25)

- `/dev-tools/api-compatibility/` compares two Swagger 2.0 files, or a Swagger 2.0 file with an OpenAPI 3 one, without conversion. Before, it refused them. `src/swagger.mjs` reads the document in the OpenAPI 3 shape; browser, CLI and MCP share it.
- Fix of an existing tool under the M1 freeze, not a new tool. Reason: Google completes "swagger diff online", "swagger compare online" and "compare swagger files online" (read 2026-12-25; no volumes).
- Changes for OpenAPI 3 files too: the same schema change in several media types is one entry ("application/json and 2 more"); a new root server address is one entry, not one for every operation; stating a default `style` or `explode` is no longer a change; a path prefix that moves between the server address and the paths is "review", not "breaking". Reference expansion may reach 250,000 nodes (was 60,000), because the Swagger file of Gitea needs 89,000.
- Check against an independent converter (`swagger2openapi` 7.0.8, not in the repository): for the Swagger Petstore, Docker Engine API 1.40 to 1.41 and 1.43 to 1.44, and Gitea 1.20 to 1.22, comparing the originals and comparing the converted files gave the same number of breaking, review, safe and compatible entries.
- Fixed on the way, for OpenAPI 3 as well: past 24 levels the resolver replaced values with `null`, which could show up as false "breaking" entries when two files nest differently. It now leaves the reference in place, and the comparison asks for a review.
- Limits: 50 media types in one `consumes` or `produces` list; 20 base paths for matching moved paths. Results on Node 24.22.2: 278/278 unit tests, 225/225 core, build and static checks passed, Chromium 88/88. Not checked: Safari, Firefox, a screen reader.
- Next: read Google Analytics users on this page (owner access needed).

# Progress — the OpenAPI comparison tells breaking from safe (2026-12-25)

- `/dev-tools/api-compatibility/` is now titled "OpenAPI Diff & Breaking Change Detector" and starts with an example of six changes. Static text explains the example, which changes break a request or a response, what "review" means, and that Swagger 2.0 must be converted first.
- The engine (`src/openapi-schema.mjs`) compares by direction. Before, almost every schema change was "review", even string to integer, and changes inside arrays were one line. New result field `compatible` and severity `compatible`; breaking changes come first. CLI and MCP share it. **CLI exit codes change with it:** a schema change that breaks clients now exits 2 instead of 3, and a safe one exits 0 instead of 3.
- A path parameter that is only renamed no longer counts as a removed operation. Parts behind external references are "review", never "breaking".
- Fix of an existing tool under the M1 freeze, not a new tool. Reason: Google completes "openapi diff", "openapi breaking changes" and "openapi breaking change" in ten ways each (read 2026-12-25; no volumes).
- Check against an independent validator: 30,000 random pairs of schemas, values tested with `@cfworker/json-schema`; no "breaking" without a refused value and no "safe" with one (undeclared fields left aside). The script is not in the repository. Schemas with `allOf`, `oneOf`, patterns and formats were not part of it.
- Next: read Google Analytics users on this page (owner access needed); decide on Swagger 2.0 input.

# Progress — the cron tool explains expressions (2026-12-25)

- `/dev-tools/cron-explainer/` says in English what an expression means, starts from the present time instead of a fixed past date, warns about the usual mistakes, and lists 19 common schedules and five surprising ones as static text. Names (MON, JAN) and shortcuts (@daily) work. Leap days are found (the search was limited to 366 days). CLI and MCP share the engine (`src/cron.mjs`); input and output field names are unchanged, `meaning`, `expression`, `warnings` and `day` are new, and `searchLimit` is now 3000 days.
- Fix of an existing tool under the M1 freeze, not a new tool. Reason: people search for "cron expression every 5 minutes" (Google completes it in ten ways, read 2026-12-25; no volumes), while the page called itself an explainer in its address and only listed times.
- Schedulers differ when both day fields are set and one is a step such as `*/2`: the cronie source needs both to match, robfig/cron v3 (Kubernetes) needs either. The tool keeps its earlier either-match result and warns with the next run on Linux. `*/1` and a `*` inside a list now count as unrestricted, as in Kubernetes; before, `0 0 */1 * 1` ran every day.
- Next: compare Google Analytics users on this page with the days before (owner access needed).

# Progress — links to the other RunLumi sections (2026-12-23)

- Every `/dev-tools/` page footer now links `/skills/`, `/mac-apps/`, `/windows/`, `/apps/`, `/games/` and `/webgames`. Before, these pages linked only the RunLumi homepage, which itself links two sections.
- `check:static` checks the links on every page; a browser test checks names, touch size and overflow at 320 and 1280 px. No tool, input or privacy change. Traffic effect is unknown until measured.
- Results on Node 24.22.2, on the working tree before the commit: core 155/155, unit 208/208, build and static checks passed, Chromium 81/81. No blockers.
- Next: read referrals between sections in Google Analytics (owner access needed).

# Progress — IndexNow after deploys (2026-12-22)

- Added an `indexnow` CI job that reports new, edited and removed `/dev-tools/` pages after a deploy. Reason: the root `robots.txt` does not list this sitemap (66 URLs), so search engines had no direct pointer to it. See GROWTH, "Telling search engines about changes".
- No tool, UI or privacy change. Indexing and traffic effects are unknown until measured.
- Next: add `/dev-tools/sitemap.xml` to the root `robots.txt` (other repository, owner action) and read index coverage in Bing Webmaster Tools and Search Console.

# Progress — update (2026-12-19)

- Migrated public assets and offline scope to `/dev-tools/` per owner request; Worker local routing returns a redirect from the bare path and 200 for the homepage and a tool page. Production routing and rollback remain unverified.
- Generated dependency lock, updated YAML to 2.9.1, fixed alias rejection, and pinned Wrangler 4.172.1. `npm audit` reported zero vulnerabilities after installation.
- Local results before committing: core checks 152/152, full unit suite 192/192, build and static checks passed, Chromium end-to-end 79/79. Automated clean-candidate gate and manual release review remain pending.
- Latest existing GitHub Actions job 151174755207 failed before any steps; cause unknown. No repository Actions secrets were listed. Deployment workflow requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. No deployment or merge performed.

# Progress — current checkpoint (2026-12-14)

**Current milestone: M0 — reproducibility.** This is the authoritative current state; historical entries below are implementation history, not completion claims.

- Baseline head before this strategy update: e77c2a94c6a2d30a0d4b8a62a684c39ed41340ae.
- 62 tools authored, nine public scenarios, CLI, experimental local MCP (24 tools), opt-in PWA and global launcher. Not production-certified.
- Evidence: 24 OpenAPI regression tests were previously run in Node 22 against matching source. Other authoring-runtime assertions are not full integrated tests.
- Latest checked pre-strategy CI run 49141274598: failure; job 151166542377 returned no steps, log download returned BlobNotFound. Exact cause unknown.
- package-lock.json absent in the observed repository; full clean install, full browser tests, production deploy and real user adoption unverified.
- New strategy: freeze new feature families until M1. Focus on JSON/Data, API/Network, AI cost/memory and release quality. See ROADMAP for exact gates and GROWTH for measurement.
- Next maintainer action: run core verification and manual runner diagnostic, obtain owner-side CI diagnosis if needed, generate/review/commit lockfile and reproduce full tests. No production deployment or source visibility change performed.

## Historical implementation log

36 initial tools plus 22 additional MVPs (58 total) authored. First batch: 11 regression cases and 32 examples exercised during authoring; not a full runtime test. Second batch: added local SQLite WASM, schema validation, Mermaid, YAML and offline inspectors. Unit and browser tests cover example runs and selected regression cases; CI results pending. Dependency lockfile, production deployment, comprehensive correctness/security testing and product-depth work remain. No fake live measurements or placeholders represented as completed production products.

## 0.2.0 reliability and developer experience
- Reworked SQLite imports to use the package's documented browser export and serve the companion WASM file locally.
- Added conservative OpenAPI local reference resolution, operation-parameter override handling, explicit unknown/review verdicts, and regression fixtures.
- Added CLI with JSON output and explicit OpenAPI exit codes; worker timeout and memory limits.
- Added homepage flagship section, lightweight UI entry, cancel, SVG/Markdown export, basic timeline visualization, disabled submit without JS, and static release checks.
- Added browser privacy, no-JS and real SQLite assertions. CI now supports manual reruns and uploads test evidence.
- Prior Actions runs 49134037537 and 49134551654 failed before exposing any step details; logs returned BlobNotFound. Exact root cause not established. New code requires successful Node, build, browser and production-mode CSP verification. No deployment or lockfile generated yet.

## Flagship depth
Upgraded cost to itemized spending, budget and sensitivity; memory sizing to explicit reserve, context/batch capacity and sensitivity; distributed-system simulation to bounded FIFO, traffic bursts, outages, retries and request conservation. 19 regression scenarios and five invalid-input checks executed directly in the authoring runtime before writing source. Full Node/Playwright CI remains blocked: run 49135861607 failed without steps or downloadable logs.

## Reproducible public engineering lab
Added nine curated public scenarios with explicit input and expected values, an indexable example library, machine-readable fixture catalog, and safe links restricted to built-in scenario identifiers. Modified inputs hide example-sharing affordance. Added fixture integrity and result assertions plus browser tests. These new browser/Node tests are authored, not yet executed in CI. No private user content is embedded in scenario links.

## v0.3.0 agent integration
Added a local stdio MCP server with a curated 24-tool allowlist, strict schemas, structured results, bounded messages, disposable workers and explicit error handling. Fifteen protocol behavior checks passed against a mock engine during authoring; real Node process tests are authored but not yet run. Added dependency-free core verification, doctor and a manually triggered runner diagnostic workflow. Five prior GitHub Actions runs failed before exposing steps; root cause remains unconfirmed. Repository remains private; no production release.

## v0.4.0 offline pack
Added an opt-in PWA offline pack: scoped service worker, exact build-time asset allowlist, SHA-256 checks, bounded downloads, versioned cache, no custom input caching, explicit removal and production-like CSP in local server. 17 pure policy checks passed during authoring (9 cache selections, 3 paths, 5 rejected paths). Added static and offline browser tests; full install/build/browser tests remain unverified. Latest pre-change CI run 49138373701 failed without accessible steps; this environment cannot reach npm registry. No production deployment.

## Daily-use navigation
Added multiword search, category filters, keyboard shortcut, empty results state and locally pinned tools. Seven pure search and preference-policy checks passed in the authoring environment. Browser assertions were added; full verification remains pending.

## OpenAPI reliability pass
Preserve property names that happen to match documentation keywords, bound reference expansion, and flag security-scheme, callback, operation ID, response status, webhook and schema dialect changes. Eight regression fixtures added. CI verification remains pending.

## OpenAPI correctness and local runtime verification
Added explicit review flags for malformed path/operation definitions, missing responses, invalid parameter lists, dynamic reference constructs, operation metadata and root security/server changes. Improved media/encoding and optional parameter reporting, and corrected array-type equality. The comparator and 24 regression tests were exercised with Node 22.16.0 in a local isolated working copy. Full repo dependency install and browser tests remain blocked by network/runner access.

## v0.5.0 — practical JSON workbench
JSON Diff now generates replay-verified forward and reverse RFC 6902 patches. Added JSON Patch and JSON Pointer tools (60 total), local CLI support through the shared registry, and separate patch/document export buttons. 28 behavioral assertions passed in the authoring JavaScript runtime. Added Node regression tests; full integrated build and Playwright verification remain pending. The existing MCP JSON diff now uses the upgraded engine; new tools remain outside the explicit MCP allowlist. No production deployment.

## Real project workflows
Added local UTF-8 file import and clear actions across multiline fields, desktop comparison layouts, Ctrl/Command+Enter, stale-result invalidation, YAML OpenAPI inputs and a two-file CLI comparison command. Added integration and privacy fixtures. These integration changes are authored but not yet executed in Node/browser CI; no claim of passing tests or full release readiness.

## v0.6.0 Network workbench
Added two local HAR tools (62 catalog entries), with explicit missing-data coverage, latency percentiles, HTTP error denominators, concurrency, origin grouping and before/after comparison. 25 behavioral checks passed directly in the authoring JS runtime. Node regression tests added but not yet run in integrated CI. No production release.

## Global keyboard launcher
Added a global tool finder on every page with Ctrl/Command+K, developer-language aliases, ranked matches, keyboard navigation and accessible native dialog. Ten pure ranking and catalog checks passed in the authoring JS runtime. Search terms stay local; the launcher only fetches the public catalog. Browser integration test added, not yet executed. The existing offline pack includes catalog.json.

## Executable release and validation pass — 2026-12-14
Confirmed strategy commit aa353933189cbb4007bc79e692724b3f5543c0d0 on main. Subsequent run 49141799731 also failed; root cause remains unknown. Added a fail-closed automated release gate, wired deploy to it, and created a reference developer task and research playbook. Seven new release-policy tests and the existing 24 OpenAPI tests passed in Node 22.16.0 in an isolated local working copy (31/31). The release-check CLI also reported a blocked preflight in that partial checkout, as intended. GitHub DNS resolution failed from the local runtime, so the full dependency/build/browser pipeline could not run. The tested gate source and tests are matched against the committed Git blobs. Next: owner-side runner diagnosis and reviewed lockfile; no net-new tool families until M1.

## Task-oriented product pass — 2026-12-14
Latest observed baseline f4170c855e400f4c8b75479b4fdd0659a05e20c9, CI run 49142323767 failed with no job steps; log download again returned BlobNotFound. Direct GitHub and npm DNS resolution failed locally. Lockfile still absent. Added five task-oriented workflow guides using existing tools, homepage discovery, workflow-aware related tools, static validation and an end-to-end task fixture. No new tool families. Six workflow-policy tests and the existing 31 available isolated Node tests passed (37/37); the new policy tests use a synthetic catalog, and workflow IDs were separately checked against source catalog IDs. Full build, browser tests, deployment and adoption remain unverified. Next owner action: restore a network-enabled checkout or runner, generate and review lockfile, run release:check. Do not repeat strategy rewrites without new evidence.

## Shared coding-agent contract
Added CLAUDE.md as a relative Git symlink to AGENTS.md; documented the single-source policy and symlink checkout fallback. No production deployment or visibility change.

## Shared result workbench — 2026-12-14
Improved existing report workflows: visible uncertainty notices, bounded cell/table/raw JSON previews, full per-table CSV exports with formula-like text neutralization, complete bounded JSON export, worker-side result serialization limit (8 million characters), and controlled rendering errors. Seven new result-helper tests plus 37 existing isolated tests passed (44/44) in Node 22.16.0. Tests cover serialization, limits, warnings, complete column selection and CSV escaping/neutralization. Actual browser integration and full build remain unverified; new Playwright fixtures are authored, not executed. No new tools, deployment, or change to release gates. Network access and missing lockfile remain the M0 blocker.
