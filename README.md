# mcp-server-toolkit

I kept running into the same problem: I wanted to let an AI agent poke at a database, some files, and an API — but I didn't want it running wild. So I built a small MCP server that hands an agent exactly four tools and nothing else. Every input goes through Zod validation, the database is read-only behind an allow-list, files stay inside one folder, and the API tool only does GETs to hosts I approve.

![How it works](docs/architecture.svg)

## What it does

Four tools, that's the whole surface:

| Tool | What it does |
| --- | --- |
| `query_database` | Read-only queries against three allow-listed tables (`users`, `products`, `orders`). Filters become `$1, $2…` parameters, so your input never ends up inside the SQL string. |
| `search_files` | Search file contents and filenames inside the workspace folder. |
| `read_file` | Read a file by relative path. `../` escapes get rejected. |
| `fetch_api` | GET a public JSON API. HTTPS only, and in real mode the host has to be on the allow-list. |

If something's wrong you get a plain error back (`Unknown column "password" for table "users"`, `File not found: "nope.md"`) instead of a crash, and empty results just say `count: 0`.

## Demo mode

With no `DATABASE_URL` set, the whole thing runs in memory — three tiny demo tables with 3 rows each, a couple of sample files, and mock answers for two jsonplaceholder paths. No Postgres, no keys, no network. Set `DATABASE_URL` and it switches to a real database. I built it this way mostly so I could run it (and test it in CI) with zero setup.

## Run it

Needs Node 20+.

```bash
git clone https://github.com/mhsenam/mcp-server-toolkit.git
cd mcp-server-toolkit
npm install
cp .env.example .env   # optional — demo mode works without it
npm run build
npm start              # demo mode, unless DATABASE_URL is set
```

| Variable | Default | What it does |
| --- | --- | --- |
| `DATABASE_URL` | *(unset → demo mode)* | Postgres connection string |
| `WORKSPACE_DIR` | `./workspace-data` | The one folder the file tools may touch |
| `API_ALLOWLIST` | `jsonplaceholder.typicode.com` | Comma-separated hosts `fetch_api` may call in real mode |
| `API_TIMEOUT_MS` | `5000` | Timeout for `fetch_api` |

No real credentials live in this repo — `.env` is git-ignored and `.env.example` is placeholders only.

## Try it

```bash
npm run smoke      # talks to the server over stdio, calls 3 tools, checks a bad call errors
npm test           # 13/13 passing
npm run typecheck
```

### Hook it up to Claude Code / Claude Desktop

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

Or poke at it with the MCP Inspector:

```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

Then click **List Tools** and try `query_database` with `{ "table": "products" }`.

## What it doesn't do

It's deliberately small: no writes to the database, no POST requests, no shell access. If you want more tables, add them to the allow-list in `src/db.ts` one at a time — don't just open the floodgates.

MIT — see [LICENSE](LICENSE).
