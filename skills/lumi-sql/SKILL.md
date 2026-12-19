---
name: lumi-sql
description: Explore SQLite queries and index plans locally with Lumi Dev.
---

# SQLite query exploration

Use `sql-playground` to run setup SQL and a query on temporary SQLite, or `database-index` to compare a query plan with and without a proposed index. Read the tool schemas and limits first.

This is a local SQLite model. Query plans differ across database engines and versions. Timings depend on the machine and are not production latency guarantees. Use synthetic or sanitized data. Never treat a faster small-fixture run as sufficient evidence for a production index.
