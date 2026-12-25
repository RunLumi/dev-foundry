---
name: lumi-sql
description: Explore SQLite queries and index plans locally with Lumi Dev.
---

# SQLite query exploration

Use `sql-playground` to run setup SQL and a query on temporary SQLite, or `database-index` to compare a query plan with and without a proposed index. Read the tool schemas and limits first.

This is a local SQLite model. Query plans differ across database engines and versions. Timings depend on the machine and are not production latency guarantees. Use synthetic or sanitized data. Never treat a faster small-fixture run as sufficient evidence for a production index.

The tool takes SQL text, not files. For a database file use the `sqlite3` command. To hand a file to a person, point to https://runlumi.app/dev-tools/sql-playground/, which opens it in the browser without an upload. If an `app.db-wal` file lies next to `app.db`, copy both: the newest rows may exist only in the `-wal` file.
