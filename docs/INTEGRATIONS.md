# Local agent integration (experimental)

Lumi Dev exposes 55 explicitly allowlisted deterministic tools over local stdio MCP. No HTTP listener, account, remote tool calls or credentials are required. It uses the existing engine through short-lived worker threads. No dependencies are needed for these selected engines; Node 22+ required. The transport targets protocol revision 2025-11-25, not every MCP revision or client. Full client interoperability remains to be tested.

## Agent first steps

From the repository root run `npm ci`, `npm run agent:setup` and `npm run agent:check`. Install all seven workflow skills with `npm run agent:setup -- --install-skill /path/to/your/skills` and restart the client. The script emits absolute executable and server paths without modifying client settings. The [capability catalog](AGENT_CATALOG.md) lists the exact 62 browser, CLI and MCP entries.

## Configure a compatible MCP client

Use the absolute path to a local checkout. Example client configuration (consult the specific client's settings format):

```json
{"mcpServers":{"lumi-dev":{"command":"node","args":["/absolute/path/dev-foundry/src/mcp.mjs"]}}}
```

Run `node src/mcp.mjs` directly for stdio; do not use npm run mcp as the client command because npm may print its own banner to stdout. Tools/list publishes strict argument schemas with example defaults; calls require explicit inputs. JSON document fields are JSON strings. Results include text and structured JSON. The server does not expose JWT, secret-bearing webhook, arbitrary WASM, SQL execution, network relay or DOM tools. It supports initialize, initialized notification, ping, tools/list and tools/call. Calls are processed sequentially; timeouts are enforced in worker threads. No task, cancellation, remote transport, resources or prompts capabilities are advertised. Local worker limits are not an OS sandbox. Never send real credentials. Tool errors are returned to the caller, not written into server logs.

## Evidence

```sh
npm run verify:core
npm test
```

The dependency-free subset tests engine examples, flagship regressions, OpenAPI, CLI and MCP process behavior. The server's implementation is based on the official [transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), [lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) and [tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) specification pages. A passing unit test does not establish MCP conformance; test the actual client before release.

## CI blocker

Five prior Actions runs failed within seconds with no exposed steps or downloadable logs. Run the manually triggered **Dependency-free core diagnostics** workflow. If even its first echo step is missing, inspect organization Actions policy, runner availability, spending/billing limits and the annotation in the GitHub web UI. Do not assume code failure or disable security checks. A successful local run proves core logic only; full browser release gates still apply.

## New tool release rule

Assess MCP support when a tool is designed. Eligible local, bounded computations ship with an allowlisted MCP operation, strict schema, actionable errors, tested example and shared engine. Verify discovery and execution with a real MCP client and compare the output with the browser or CLI. Test invalid and oversized input. If an operation handles secrets, executes arbitrary code, accesses the network or cannot be bounded safely, document its exclusion and a safe alternative. Never expose it solely to reach a coverage target.

Remote MCP is a separate product and security decision. It requires explicit authorization, an input privacy notice, request limits, abuse controls, cost limits and deployment verification. The current server remains local stdio.

## Install and upgrade

Clone the repository to a stable directory, use Node 22 or newer, and run `npm ci`. Run `npm run agent:setup` and add the printed server entry to your client's MCP configuration. The script uses absolute paths and does not change client settings. Run `npm run agent:setup -- --install-skill /path/to/your/skills` and restart the client. Run `npm run agent:check` to start the actual server and verify discovery. Client-specific skill and MCP configuration formats vary.

For an upgrade, inspect local changes with `git status`, fetch and review the intended release or commit, then update the checkout without overwriting local work. Run `npm ci`, `npm run agent:check` and `npm test`. Run the install command again to update the skill, then restart the client. If the checkout or Node executable moved, rerun setup and update the client configuration. Pin a reviewed commit when repeatability matters. The project does not publish an automatic update service. Check `git status` first and preserve your own changes. Prefer reviewed tags or commit hashes for repeatable installations. `npm run agent:catalog` shows which tools are available through each interface.
