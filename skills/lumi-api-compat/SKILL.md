---
name: lumi-api-compat
description: Compare OpenAPI specifications and review API compatibility changes with local Lumi Dev tools.
---

# API compatibility review

Use `api-compatibility` through Lumi Dev MCP or CLI when given before and after Swagger 2.0 or OpenAPI 3.x documents. Inspect the schema and limits first. Supply document contents as strings. Never ask the tool to fetch external references.

Each change has a severity. `breaking`: the old contract allowed a request that is now refused, or the new response can hold what the old contract excluded. `review`: the documents do not settle it. `addition` and `compatible`: old clients keep working by contract. Report every `breaking` and `review` entry and every item in `unresolved`. The two documents may use different versions; then the verdict is at least a manual review.

Separate reported structural changes from compatibility conclusions. External references, cycles and semantic changes require manual review. A clean report does not guarantee client compatibility. State which input versions and assumptions you checked.
