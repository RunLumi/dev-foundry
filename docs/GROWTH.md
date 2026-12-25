# Growth, evidence and privacy

## Goal

Earn repeat use from engineers who complete real jobs. Acquisition, usability, trust and distribution are one system. Do not optimize page views alone.

## Metrics

| Metric | Operational definition | Source |
|---|---|---|
| North star | Unique consenting developers who report or record at least one useful real task in a trailing 7-day window | Consented research cohort or approved opt-in instrumentation; not all visitors |
| Task completion | Successful outcome confirmed by observer/user on a realistic fixture; an engine returning without error alone is not completion | Task testing |
| Time to useful result | Time from task start to correct actionable output | Consented usability study |
| Repeat use | Consenting testers completing a separate real task within 14 days | Follow-up or approved opt-in measurement |
| Qualified organic visits | Human-intent organic search visits, approximated using Search Console clicks; label limitations | Search Console, aggregate |
| Earned references | Independent external links/recommendations; exclude owned/promotional duplicates | Manual review |
| Quality guardrail | Critical incorrect-result/security/privacy incidents, error cases, accessible workflow and operating cost | Tests, reports, owner review |

Track numerator, denominator, date range, source, uncertainty and missingness. No invented counts. Search clicks are not unique users, and successful executions are not necessarily correct results. Until approved instrumentation exists, use manual consented research for completion and repeat use; report site-wide user-level metrics as unknown.

## Privacy and instrumentation

Core product remains local-only. No user artifacts, input values, prompts, raw searches, filenames, tokens, IP-derived fingerprints, URLs with private data, headers, result data or identity tracking are sent by the tools. The website loads Google Analytics `G-V8Y0WNBFML` on every public `/dev-tools/` page to count visits. Page locations and referrers omit query and fragment values; the site analytics code does not send tool inputs or outputs as custom events. Google may use cookies and process device and usage data. Use aggregate Search Console data and manual user research initially. Any future product events must be approved and reviewed separately: allowlisted tool slug, coarse event type (start, local success/error), version, coarse time bucket only; no arbitrary payload. Never sacrifice the local-first promise for a dashboard.

Visit counts from before 2026-12-25 are too low: the page's own security policy refused one of Google's analytics hosts (see PROGRESS). Compare only periods after that release.

## Founder-led distribution

1. Learn: 20 targeted developers; 10 feedback invitations; observe five genuine tasks. Ask which existing tool they used and why they would switch.
2. Launch: seven flagship landing pages and three runnable examples. Link to exact tools from helpful documentation and relevant discussions, transparently disclosing affiliation.
3. Compound: publish original reproducible engineering experiments, correct source-backed methodology, interoperable outputs, and useful integration guides. Make public scenario links shareable without user inputs. Respond to genuine issues.
4. Review weekly: task completion, return intent/behavior, Search Console, earned references, quality and cost. Select one bottleneck. Change one meaningful variable and record result.

No purchased reviews, backlinks, fake traffic, mass outreach, scraping private data, doorway pages, AI-generated filler, or misleading superiority claims. Search and AI discoverability follow usefulness and crawlability; no ranking guarantee. Keep canonical URLs and sitemap consistent, add real examples and source links, and localize only when quality can be sustained.

## Telling search engines about changes

After each deploy from `main`, the `indexnow` job in `ci.yml` runs [`scripts/indexnow.mjs`](../scripts/indexnow.mjs). It sends the public URLs of new, edited and removed pages to IndexNow (Bing, Yandex, Seznam, Naver and others; not Google). No visitor data or tool input is sent. The record of accepted pages lives in the GitHub Actions cache; without it (the first run, or after GitHub drops a cache unused for 7 days) every page is sent. A failed send is a warning on the run, and the pages go out with the next deploy. The key is public by design: the build publishes it as `/dev-tools/<key>.txt`. "Accepted" means received, not indexed; measure indexing in Bing Webmaster Tools.

## Experiments

| Hypothesis | Cheapest test | Continue when | Otherwise |
|---|---|---|---|
| JSON patch workflow saves switching tools | Compare 10 realistic tasks with current alternative | 8/10 complete unaided and users prefer output/workflow | Fix or narrow the workflow |
| API/HAR diagnosis earns repeat usage | Five developers use sanitized real project captures/specs | At least three return or request another use | Interview on friction and alternative |
| Engineering examples generate earned discovery | Publish three original examples and share where appropriate | At least three independent references or actionable integrations within 30 days | Change topic/distribution; do not mass-produce |
| Agent integration matters | Five independent projects try CLI/MCP | At least five repeated project uses or strong repeated integration requests before extension investment | Keep local CLI, defer extension |

Small samples are directional. Do not infer statistical significance from them. No growth milestone is achieved until dated evidence is recorded. Monthly owner review: double down on useful workflows, fix the bottleneck, or stop spending on the hypothesis.
