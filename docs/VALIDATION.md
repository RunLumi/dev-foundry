# Developer validation playbook

Purpose: establish that Lumi Dev solves recurring jobs better than a developer's existing workflow. This is a test protocol, not collected user feedback.

## Before launch: reference task battery

Use checked-in synthetic/public fixtures and independent expected values. Never paste real credentials, private source or employer data into a public example. Record commit, device/browser, elapsed task time, outcome, errors, and limitations.

| ID | Real job | Reference task | Correct result / observable outcome |
|---|---|---|---|
| J01 | Inspect changed API payload | Compare {a:[1,2],b:true} with {a:[1,3,4],b:true}; download patch and reverse | Forward patch produces second document; reverse produces first |
| J02 | Safely edit JSON | Test then replace a field; try a failing test before replacement | Correct update on success; original unchanged on failure |
| A01 | Avoid broken deployment | Compare OpenAPI YAML with GET /users present versus removed | One detected operation removal; CLI exit 2 |
| A02 | Handle ambiguous contract | Compare a specification containing an unresolved external reference | Explicit manual review; no clean compatibility claim or remote fetch |
| N01 | Investigate a slow request | Three synthetic 100/200/300 ms requests with statuses 200/500/0 | p50 200 ms, p95 300 ms, one HTTP error among two known HTTP statuses, status 0 separate |
| N02 | Verify network improvement | Compare equal-count captures with durations 100 ms and 80 ms | Delta -20 ms; no causal or page-load guarantee |
| I01 | Estimate AI budget | 4,000 uncached input at $2/M, 1,000 cached at $0.50/M, 800 output at $8/M, 100,000 requests, $30 fixed | $1,520 monthly, assumptions explicit |
| I02 | Estimate local model memory | 8B at 4 bits; 32 layers, 8 KV heads, 128 head size, 16-bit KV, 8192 tokens, batch 1 | Weights about 3.725 GiB and KV 1 GiB before overhead/reserve |
| R01 | Understand outage recovery | Run built-in outage-recovery scenario with 100 req/s, capacity 200, 10-second outage, 60-second capture | Peak backlog 1,000; completed 6,000; final backlog 0 |
| D01 | Reproduce query | Run join-example fixture in SQLite | Ada, 75; actual local SQL execution |

Keep sample calculations independent of engine output. These are deliberately small correctness fixtures, not a benchmark of real infrastructure. For each applicable task, include malformed input, boundary, privacy and accessibility checks. Link relevant automated tests in the release evidence.

## After launch: unbiased developer task testing

Recruit developers who already perform one of the three P0 workflows. Ask for consent, use synthetic/sanitized representative artifacts, and avoid asking participants to send employer data. Observe rather than coach. Use a comparable task with their current alternative; alternate order where practical to reduce learning bias.

Session script (15–20 minutes):
1. Ask: when did you last do this job, and what did you use?
2. Give a concrete task and success condition. Let the participant choose their familiar tool first or second.
3. Record success without help, time to correct actionable output, errors, switching steps and privacy concerns. Stop a stuck task after a fixed five minutes.
4. Ask which workflow they would choose next time and why; collect one highest-impact improvement.
5. With consent, follow up once after 14 days to ask whether they completed another real job. No persistent product tracking.

Use participant codes, not names, in the repository. Do not commit raw research artifacts. Keep private consent/contact records separately with approved access and short retention.

## Evidence record (template, not actual results)

- Date, tested commit, workflow/task ID, device/browser
- Participant code and consent recorded separately
- Alternative used, task outcome (success / partial / failed), seconds, assistance count
- Whether output was independently checked
- Main friction, stated preference, observed repeat use (yes / no / unknown)
- Next change, owner, retest date

## Decision rules

Start with ten independent observed tasks; target at least eight unaided successes. Investigate any incorrect result even if users liked the interface. Fix the three most consequential repeated frictions before feature expansion. Aim for at least three of ten consenting testers completing another genuine task within 14 days; missing follow-up stays unknown. Compare time only on tasks completed correctly, report sample sizes and both failure counts. Do not infer population-wide adoption from a small cohort.

Weekly review: choose the bottleneck with highest observed impact. If two focused iterations fail to improve completion or repeat use, narrow the target job or change distribution before building another category. The founder owns recruitment and follow-up; engineering owns defects and retests.

## Task discovery validation
Start from the homepage, choose a workflow by job rather than tool name, find the correct comparison or inspection tool, execute a realistic fixture, and export the intended artifact. Record whether the developer found the correct starting point without help, along with task success and time. Verify workflow links and offline availability in the actual build. A passing navigation test is not evidence of real-user adoption.

## Report usability
For A02 and N01, require review-needed findings and missing measurements to be visible without opening raw JSON. For JSON and HAR comparisons, ask the participant to locate a specific change and export a useful table. Verify full JSON values remain intact, preview limits are explicit, and CSV export is clearly a convenience format. Record whether they can explain the result's limitations correctly.
