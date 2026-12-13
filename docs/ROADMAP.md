# Execution roadmap — outcome first

Baseline: 62 catalog implementations, nine public scenarios, browser/CLI/experimental 24-tool local MCP, opt-in offline pack and global launcher. Full install/build/browser verification and production release are unconfirmed. Latest observed CI run 49141274598 failed with no exposed job steps and log download returned BlobNotFound. Root cause is unknown.

**Critical path:** M0 reproducible runtime → M1 verified release → M2 real developer evidence → M3 repeatable acquisition → M4 justified expansion. These are gates, not calendar promises. Do not skip one because a later feature is attractive.

## M0 — recover reproducibility (first 1–2 engineering days once access is available)

Owner: maintainer; GitHub/Cloudflare owner for permission or billing blockers.

| Task | Acceptance / evidence |
|---|---|
| Diagnose runner before changing app code | GitHub run URL, job steps/annotation or explicit owner diagnosis; run dependency-free diagnostics |
| Reproduce checkout locally on Node 22+ | Exact commit recorded; doctor and verify:core results captured |
| Generate dependency lock | Successful install; review dependency versions, advisories and licenses; commit package-lock.json; use npm ci |
| Fix real failures | Minimal patches and regression fixtures; no hidden skips |
| Establish reproducible build | npm test, npm run build and npm run check:static pass at one commit |
| Establish browser execution | Install Playwright Chromium; run full browser suite; retain report and failure artifacts |

Commands: see RELEASE. If GitHub Actions fails before any step, inspect repo/org Actions settings, hosted-runner availability, billing/spending and UI annotations. Do not invent a root cause. If unavailable, owner runs the same commands from a network-enabled trusted checkout. A locally passing core is useful but not a full release.

**Exit:** successful locked install + automated checks on exact candidate; remaining browser/platform findings enumerated. If blocked, focus on reproducible diagnostics, correctness defects or manual validation that does not require the blocked service. No new feature families.

## M1 — release a genuinely useful first product (next 3–7 engineering days, conditional)

Seven flagship routes: json-diff, api-compatibility, har-analyzer, har-comparison, llm-cost-calculator, local-llm-hardware, sql-playground. JSON patch/pointer, schema and existing scenarios must be discoverable where relevant. Reliability simulation is the next differentiating workflow.

| Workflow | Required acceptance |
|---|---|
| JSON | Compare real fixture, export forward/reverse patch, apply both correctly; malformed payload fails safely |
| API | JSON/YAML file comparison, removed operations and required inputs detected; unresolved constructs marked review; CLI exit codes match docs |
| HAR | Import a sanitized real capture, show missing measurement coverage, latency and error denominator; no path/header/body in report; compare equivalent captures |
| AI | Editable units and prices, itemized costs, memory/headroom scenarios; independent expected values; no implied live pricing |
| SQLite | Actual WASM query and index plan execute under production CSP and offline where offered |
| Shared UX | Global finder, file imports, keyboard use, responsive comparison, safe export, stale-result cancellation, useful errors |
| Release | All exposed tools pass their applicable tests; canonical sitemap, security/privacy checks, exact deployment candidate and rollback identified |

For each flagship use at least one realistic fixture, independent expected outputs, one invalid case and one relevant boundary. Test Chromium, WebKit/Safari and Firefox for flagship flows or explicitly withhold unsupported functionality. Use actual device/browser tests where emulation is insufficient. Record median task time on five fixed sample tasks, target simple ready-input result within 10 seconds and realistic compare/import task within 60 seconds. Targets are not measured achievements.

All exposed catalog tools need a successful example and applicable error case, not only the flagships. If a tool cannot meet the gate, fix it or explicitly exclude it from routes, search, sitemap, offline pack and related links in a reviewed release-scope change; do not silently drop tests. Current build still publishes the entire catalog, so any scope change requires implementation and verification.

Owner approves deployment to /dev/. Verify root routing, /dev/ scope, production CSP, canonical/sitemap, no duplicate origin and rollback. Smoke test the seven routes in production. Record exact deploy commit and evidence. Submit sitemap only after live success.

**Exit:** RELEASE gates passed, production smoke evidence available, no known critical correctness/privacy defect. No claim of production readiness before this.

## M2 — prove usefulness (first 14–30 days after launch)

Owner: founder, supported by engineering.

- Identify 20 relevant independent developers who already do these jobs; invite 10 to test, observe at least 5 real tasks with consent. No unsolicited mass messages.
- Ask what they currently use, use a non-sensitive representative task, measure completion, time, errors and preferred alternative. Record anonymized outcomes, not private artifacts.
- Fix the top three observed friction points; test with new users. Prioritize failures before polishing or adding tools.
- Publish three useful engineering walkthroughs with reproducible fixtures and one concise release announcement in appropriate communities; request feedback, not artificial backlinks.

Success threshold (decision gate, not forecast): at least 8 of 10 independent observed tasks complete unaided, at least 3 of 10 consenting testers return for another genuine job within 14 days, and at least 3 unsolicited recommendations, external references or concrete requests to integrate. Use small-sample results directionally. If thresholds miss, investigate whether the job, differentiation, discovery or usability is wrong; narrow scope and retest once. Do not respond by building 50 more tools.

## M3 — repeatable acquisition (days 30–90 after launch, only if M2 supports it)

- Make the best two workflows exceptional relative to the observed alternatives; use actual task-completion and speed evidence.
- Improve high-intent landing pages, examples, internal links and documentation. Verify Search Console impressions, clicks and index coverage. Publish only genuinely useful pages.
- Introduce CLI/MCP through reproducible examples and ask five independent projects to try an integration. No IDE extension yet unless repeated demand is documented.
- Review weekly metrics in GROWTH; target 1,000 qualified organic visits/month and 20 opted-in weekly successful developers by day 90 as stretch goals, not predictions. If the opted-in cohort is too small, report unknown rather than inferring returning users from page views.

Exit: repeat use, at least one reproducible acquisition channel and maintenance cost within owner budget. If no traction after two focused iterations, stop expanding and reassess the wedge.

## M4 — expand with evidence (after M3)

| Candidate | Trigger |
|---|---|
| Verified model pricing and exact tokenizers | At least five independent recurring AI-workflow users request these and provenance/update owner exists |
| VS Code extension / CI integration | At least five independent projects use CLI/MCP repeatedly or ask for the same integration |
| More engineering simulations | Reproducible scenario is cited or reused by independent developers and real demand for another model is observed |
| Localization | A meaningful non-English search cohort or explicit requests, with native-language QA |
| Community submissions | Existing contribution workflow, trust review, license policy and maintainer capacity |

Choose one vertical slice, benchmark it against the current alternative, and prove demand before another. Revisit targets monthly; do not confuse targets with evidence.

## Immediate next action

Run the dependency-free diagnostics and obtain the exact reason the latest CI run failed before job steps. In parallel run core checks in a trusted checkout. Once network/dependencies are available, commit the lockfile and complete the M0 gates. The next owner decision is production approval after M1 evidence, not a new tool category.

## Execution artifacts
Use `npm run release:check` as the standard automated M0/M1 candidate check after committing the lockfile. See `artifacts/release-check.json` for the exact candidate and first failed gate. Use [VALIDATION](VALIDATION.md) for reference tasks and the independent developer study. Commit only anonymized, consented aggregate research findings; do not invent evidence or upload private inputs.

## Next executable handoff
The next owner-controlled step is to restore one network-enabled trusted checkout or working GitHub runner. Generate the actual lockfile; run `npm run release:check` and retain the first failure and evidence. Only then address the actual failing dependency or browser test. While blocked, work on existing workflow completeness, not more tool families or roadmap layers. The task-oriented `/dev/workflows/` hub connects the existing five workflows; verify its links, sitemap, offline inclusion and flagship task completion during M1.
