---
name: lumi-network-captures
description: Analyze or compare sanitized HAR captures locally with Lumi Dev.
---

# Network capture analysis

Use `har-analyzer` for one capture or `har-comparison` for before and after. Ask the user to sanitize captures first: https://runlumi.app/dev-tools/har-analyzer/ saves a cleaned copy in the browser, without uploading the file. HAR files may contain credentials, cookies, personal data, paths and internal hostnames. Process captures locally and do not paste them into external services.

Check capture completeness and missing measurements. A capture span is not necessarily page-load time. Before and after summaries are descriptive unless workloads, cache state, browser and network conditions are matched. Ask the user to inspect exported hostnames before sharing reports.
