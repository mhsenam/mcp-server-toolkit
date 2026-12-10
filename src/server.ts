import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { config, FetchApiInput, QueryDatabaseInput, ReadFileInput, SearchFilesInput } from "./config.js";
import { queryDatabase } from "./db.js";
import { readWorkspaceFile, searchFiles } from "./tools/files.js";
import { fetchApi } from "./tools/fetchApi.js";

function text(obj: unknown): { content: { type: "text"; text: string }[] } {
  return { content: [{ type: "text" as const, text: JSON.stringify(obj, null, 2) }] };
}

function error(message: string) {
  return { content: [{ type: "text" as const, text: `Error: ${message}` }], isError: true };
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "mcp-server-toolkit",
    version: "1.0.0",
  });

  server.registerTool(
    "query_database",
    {
      title: "Query database (read-only)",
      description:
        "Read-only query over an allow-listed table (users, products, orders) with exact-match filters. " +
        "In demo mode (no DATABASE_URL) it reads an in-memory dataset; otherwise it runs a parameterised Postgres query.",
      inputSchema: QueryDatabaseInput.shape,
    },
    async (args) => {
      try {
        const input = QueryDatabaseInput.parse(args);
        return text(await queryDatabase(input));
      } catch (err) {
        return error(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.registerTool(
    "search_files",
    {
      title: "Search files in workspace",
      description: "Search file contents (and filenames) inside the sandboxed workspace directory. Paths cannot escape it.",
      inputSchema: SearchFilesInput.shape,
    },
    async (args) => {
      try {
        const input = SearchFilesInput.parse(args);
        const result = await searchFiles(input.query, input.path, input.maxResults);
        if (result.count === 0) {
          return text({ ...result, note: `No files in the workspace matched "${input.query}".` });
        }
        return text(result);
      } catch (err) {
        return error(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.registerTool(
    "read_file",
    {
      title: "Read a workspace file",
      description: "Read a file inside the sandboxed workspace directory (relative path, e.g. notes/todo.md).",
      inputSchema: ReadFileInput.shape,
    },
    async (args) => {
      try {
        const input = ReadFileInput.parse(args);
        return text(await readWorkspaceFile(input.path, input.maxChars));
      } catch (err) {
        return error(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.registerTool(
    "fetch_api",
    {
      title: "Fetch a public API (GET only)",
      description:
        "GET a JSON API over https. In demo mode it returns mock data for two jsonplaceholder paths; " +
        "in real mode the host must be on API_ALLOWLIST.",
      inputSchema: FetchApiInput.shape,
    },
    async (args) => {
      try {
        const input = FetchApiInput.parse(args);
        return text(await fetchApi(input.url));
      } catch (err) {
        return error(err instanceof Error ? err.message : String(err));
      }
    },
  );

  return server;
}

export { config, z };
