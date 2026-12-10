import { z } from "zod";

/** Runtime config, read once from env. No secrets are ever logged. */
export const config = {
  databaseUrl: process.env.DATABASE_URL?.trim() || undefined,
  workspaceDir: process.env.WORKSPACE_DIR?.trim() || "./workspace-data",
  apiAllowlist: (process.env.API_ALLOWLIST?.trim() || "jsonplaceholder.typicode.com")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean),
  apiTimeoutMs: Number(process.env.API_TIMEOUT_MS || 5000),
  /** Demo mode when no DATABASE_URL is set: tools use in-memory data. */
  get demoMode(): boolean {
    return !this.databaseUrl;
  },
};

export const QueryDatabaseInput = z.object({
  table: z.enum(["users", "products", "orders"]),
  limit: z.number().int().min(1).max(100).default(10),
  /** Optional exact-match filters, e.g. { "status": "paid" }. Keys must be allow-listed columns. */
  filters: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
});

export const SearchFilesInput = z.object({
  query: z.string().trim().min(1).max(200),
  /** Subdirectory inside WORKSPACE_DIR, e.g. "notes". Defaults to the root. */
  path: z.string().trim().max(200).default("."),
  maxResults: z.number().int().min(1).max(50).default(10),
});

export const ReadFileInput = z.object({
  /** Path relative to WORKSPACE_DIR, e.g. "notes/todo.md". */
  path: z.string().trim().min(1).max(500),
  maxChars: z.number().int().min(1).max(100_000).default(10_000),
});

export const FetchApiInput = z.object({
  url: z.string().url().max(500),
  /** GET only — the tool never mutates a remote service. */
  method: z.literal("GET").default("GET"),
});
