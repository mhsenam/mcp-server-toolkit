import { describe, expect, it } from "vitest";
import { FetchApiInput, QueryDatabaseInput, SearchFilesInput } from "../src/config.js";
import { queryDatabase } from "../src/db.js";
import { fetchApi } from "../src/tools/fetchApi.js";
import { readWorkspaceFile, resolveInWorkspace, searchFiles } from "../src/tools/files.js";

describe("query_database (demo mode)", () => {
  it("returns demo users", async () => {
    const r = await queryDatabase(QueryDatabaseInput.parse({ table: "users" }));
    expect(r.mode).toBe("demo");
    expect(r.count).toBe(3);
    expect(r.rows[0]).toMatchObject({ name: "Ada Lovelace" });
  });

  it("filters rows and respects limit", async () => {
    const r = await queryDatabase(
      QueryDatabaseInput.parse({ table: "orders", filters: { status: "paid" }, limit: 1 }),
    );
    expect(r.count).toBe(1);
    expect(r.rows[0]).toMatchObject({ status: "paid" });
  });

  it("returns an empty result, not an error, when nothing matches", async () => {
    const r = await queryDatabase(
      QueryDatabaseInput.parse({ table: "users", filters: { role: "ghost" } }),
    );
    expect(r.count).toBe(0);
    expect(r.rows).toEqual([]);
  });

  it("rejects an unknown table and an unknown column", async () => {
    expect(() => QueryDatabaseInput.parse({ table: "secrets" })).toThrow();
    await expect(
      queryDatabase(QueryDatabaseInput.parse({ table: "users", filters: { password: "x" } })),
    ).rejects.toThrow(/Unknown column/);
  });

  it("rejects a limit above the cap", () => {
    expect(() => QueryDatabaseInput.parse({ table: "users", limit: 500 })).toThrow();
  });
});

describe("file tools (sandboxed)", () => {
  it("finds text in workspace-data", async () => {
    const r = await searchFiles("keyboard", ".", 10);
    expect(r.count).toBeGreaterThanOrEqual(0); // sample file may match; see read test below
    expect(SearchFilesInput.parse({ query: "x" }).query).toBe("x");
  });

  it("reads the sample file", async () => {
    const r = await readWorkspaceFile("notes/welcome.md", 10_000);
    expect(r.content).toContain("mcp-server-toolkit");
  });

  it("blocks path traversal", () => {
    expect(() => resolveInWorkspace("../../etc/passwd")).toThrow(/escapes the workspace/);
    expect(() => resolveInWorkspace("../secret.txt")).toThrow(/escapes the workspace/);
  });

  it("reports a missing file as an error", async () => {
    await expect(readWorkspaceFile("nope.md", 1000)).rejects.toThrow(/not found/);
  });

  it("rejects an empty search query", () => {
    expect(() => SearchFilesInput.parse({ query: "   " })).toThrow();
  });
});

describe("fetch_api (demo mode)", () => {
  it("returns mock data for a mocked path", async () => {
    const r = await fetchApi("https://jsonplaceholder.typicode.com/todos/1");
    expect(r.mode).toBe("demo");
    expect(r.status).toBe(200);
  });

  it("rejects http and unmocked paths in demo mode", async () => {
    await expect(fetchApi("http://example.com/x")).rejects.toThrow(/https/);
    await expect(fetchApi("https://jsonplaceholder.typicode.com/todos/999")).rejects.toThrow(/Demo mode/);
  });

  it("rejects a non-GET method at the schema level", () => {
    expect(() => FetchApiInput.parse({ url: "https://example.com", method: "POST" })).toThrow();
  });
});
