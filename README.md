A small, well-documented MCP server that gives AI agents safe access to a real tool (DB, files, or an API).

`mcp-server-toolkit` is a weekend-sized [Model Context Protocol](https://modelcontextprotocol.io/) server in TypeScript. It exposes four tools to an MCP host (Claude Code, MCP Inspector, Claude Desktop, …) with safety built in: allow-listed tables and parameterised SQL, a file sandbox, GET-only API fetching with a host allow-list, and Zod validation on every input.

> **Demo mode:** with no `DATABASE_URL` set, the server runs entirely in-memory — no Postgres, no API key, no network. Set `DATABASE_URL` to switch to a real database.

## How it works / architecture

```
MCP host (Claude Code / Inspector)
        │  JSON-RPC over stdio
        ▼
src/index.ts          — stdio transport, logs the mode on startup
src/server.ts         — McpServer + 4 registered tools, Zod-validated
src/config.ts         — env config + Zod input schemas
src/db.ts             — allow-listed tables; parameterised pg queries,
                        or the in-memory demo dataset when DATABASE_URL is unset
src/tools/files.ts    — search_files / read_file, sandboxed to WORKSPACE_DIR
src/tools/fetchApi.ts — fetch_api (GET, https only); mock data in demo mode
```

Safety rules:

- **DB:** only `users`, `products`, `orders` and their listed columns can be queried. Filters become `$1, $2…` parameters — user input is never interpolated into SQL. Read-only by construction (no raw SQL input at all).
- **Files:** every path is resolved inside `WORKSPACE_DIR`; `../` escapes are rejected. Missing directories return empty results, missing files return a clear error.
- **API:** GET only, `https:` only. In real mode the host must be on `API_ALLOWLIST`. In demo mode two `jsonplaceholder.typicode.com` paths return mock data and anything else explains itself.

## Tools

| Tool | What it does | Example input |
| --- | --- | --- |
| `query_database` | Read-only query of an allow-listed table | `{ "table": "users", "limit": 5, "filters": { "role": "admin" } }` |
| `search_files` | Search file contents/filenames in the workspace | `{ "query": "keyboard", "maxResults": 10 }` |
| `read_file` | Read a workspace file (relative path) | `{ "path": "notes/welcome.md" }` |
| `fetch_api` | GET a public JSON API | `{ "url": "https://jsonplaceholder.typicode.com/todos/1" }` |

Errors are returned as MCP `isError` results with a plain message, e.g. `Unknown column "password" for table "users"`, `File not found: "nope.md"`, or `Host "example.com" is not allow-listed`. Empty results return `count: 0` with a note instead of failing.

## Setup

Requires Node.js 20+.

```bash
git clone https://github.com/mhsenam/mcp-server-toolkit.git
cd mcp-server-toolkit
npm install
cp .env.example .env   # optional; demo mode works with no .env at all
npm run build
```

### Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | *(unset → demo mode)* | Postgres connection string, e.g. `postgres://user:pass@localhost:5432/mydb` |
| `WORKSPACE_DIR` | `./workspace-data` | Directory the file tools may read/search |
| `API_ALLOWLIST` | `jsonplaceholder.typicode.com` | Comma-separated hosts `fetch_api` may call in real mode |
| `API_TIMEOUT_MS` | `5000` | Timeout for `fetch_api` |

No real credentials are committed anywhere — `.env` is git-ignored and `.env.example` contains only placeholders.

## How to run it

```bash
# Demo mode (no Postgres, no API key)
npm start

# With a real Postgres (tables users/products/orders with the columns in src/db.ts)
DATABASE_URL=postgres://user:pass@localhost:5432/mydb npm start

# Smoke test against the built server over stdio (lists tools, calls 3 of them, checks an invalid call errors)
npm run smoke

# Tests / typecheck
npm test
npm run typecheck
```

## Connect it to an MCP host

### Claude Code / Claude Desktop (`~/.claude.json` or `claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "mcp-server-toolkit": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server-toolkit/dist/index.js"],
      "env": {
        "WORKSPACE_DIR": "/absolute/path/to/mcp-server-toolkit/workspace-data"
      }
    }
  }
}
```

With a real database, add `"DATABASE_URL": "postgres://user:pass@localhost:5432/mydb"` to `env` (keep that config local — never commit it).

### MCP Inspector

```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

Then open the Inspector URL, click **List Tools**, and try `query_database` with `{ "table": "products" }`.

## Demo note

The demo dataset is three tiny tables (`users`, `products`, `orders`, 3 rows each) plus the sample files in `workspace-data/notes/welcome.md`. It exists so the server is fully usable — and testable in CI — with zero setup. It is not a production database: to use your own data, point `DATABASE_URL` at Postgres with the same table/column names (see `ALLOWED_TABLES` in `src/db.ts`) and extend the allow-list deliberately, one table at a time.

## Development

```bash
npm run build      # tsc → dist/
npm run typecheck  # tsc --noEmit
npm test           # vitest
```

CI (`.github/workflows/ci.yml`) runs install, typecheck, build, tests, and the smoke test on every push/PR to `main`.

## License

MIT — see [LICENSE](LICENSE).
