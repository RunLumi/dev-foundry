---
name: lumi-api-compat
description: Compare OpenAPI specifications and review API compatibility changes with local Lumi Dev tools.
---

# API compatibility review

Use `api-compatibility` through Lumi Dev MCP or CLI when given before and after OpenAPI 3.x documents. Inspect the schema and limits first. Supply document contents as strings. Never ask the tool to fetch external references.

Separate reported structural changes from compatibility conclusions. External references, cycles and semantic changes require manual review. A clean report does not guarantee client compatibility. State which input versions and assumptions you checked.
