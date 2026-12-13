# Progress — 2026-12-13

36 initial tools plus 22 additional MVPs (58 total) authored. First batch: 11 regression cases and 32 examples exercised during authoring; not a full runtime test. Second batch: added local SQLite WASM, schema validation, Mermaid, YAML and offline inspectors. Unit and browser tests cover example runs and selected regression cases; CI results pending. Dependency lockfile, production deployment, comprehensive correctness/security testing and product-depth work remain. No fake live measurements or placeholders represented as completed production products.

## 0.2.0 reliability and developer experience
- Reworked SQLite imports to use the package's documented browser export and serve the companion WASM file locally.
- Added conservative OpenAPI local reference resolution, operation-parameter override handling, explicit unknown/review verdicts, and regression fixtures.
- Added CLI with JSON output and explicit OpenAPI exit codes; worker timeout and memory limits.
- Added homepage flagship section, lightweight UI entry, cancel, SVG/Markdown export, basic timeline visualization, disabled submit without JS, and static release checks.
- Added browser privacy, no-JS and real SQLite assertions. CI now supports manual reruns and uploads test evidence.
- Prior Actions runs 49134037537 and 49134551654 failed before exposing any step details; logs returned BlobNotFound. Exact root cause not established. New code requires successful Node, build, browser and production-mode CSP verification. No deployment or lockfile generated yet.
