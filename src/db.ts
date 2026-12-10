import { Pool } from "pg";
import type { z } from "zod";
import { config, type QueryDatabaseInput } from "./config.js";

/** Allow-listed tables and their columns. Nothing else can be queried. */
export const ALLOWED_TABLES = {
  users: ["id", "name", "email", "role"],
  products: ["id", "name", "price", "in_stock"],
  orders: ["id", "user_id", "product_id", "status", "total"],
} as const;

export type TableName = keyof typeof ALLOWED_TABLES;

/** In-memory demo dataset — used when DATABASE_URL is absent. */
export const DEMO_DATA: Record<TableName, Record<string, unknown>[]> = {
  users: [
    { id: 1, name: "Ada Lovelace", email: "ada@example.com", role: "admin" },
    { id: 2, name: "Alan Turing", email: "alan@example.com", role: "user" },
    { id: 3, name: "Grace Hopper", email: "grace@example.com", role: "user" },
  ],
  products: [
    { id: 1, name: "Mechanical Keyboard", price: 129.99, in_stock: true },
    { id: 2, name: "USB-C Hub", price: 49.5, in_stock: true },
    { id: 3, name: "4K Monitor", price: 349.0, in_stock: false },
  ],
  orders: [
    { id: 1, user_id: 1, product_id: 1, status: "paid", total: 129.99 },
    { id: 2, user_id: 2, product_id: 2, status: "shipped", total: 49.5 },
    { id: 3, user_id: 3, product_id: 3, status: "pending", total: 349.0 },
  ],
};

let pool: Pool | undefined;

function getPool(): Pool {
  if (!pool) pool = new Pool({ connectionString: config.databaseUrl });
  return pool;
}

function queryDemo(input: z.infer<typeof QueryDatabaseInput>) {
  const rows = DEMO_DATA[input.table].filter((row) =>
    Object.entries(input.filters).every(([k, v]) => row[k] === v),
  );
  return { mode: "demo" as const, table: input.table, count: rows.length, rows: rows.slice(0, input.limit) };
}

export async function queryDatabase(input: z.infer<typeof QueryDatabaseInput>) {
  // Validate filter keys against the allow-list — never interpolate user input into SQL.
  const allowed = ALLOWED_TABLES[input.table];
  for (const key of Object.keys(input.filters)) {
    if (!allowed.includes(key as never)) {
      throw new Error(`Unknown column "${key}" for table "${input.table}". Allowed: ${allowed.join(", ")}`);
    }
  }
  if (config.demoMode) return queryDemo(input);

  const where = Object.keys(input.filters);
  const sql = `SELECT ${allowed.map((c) => `"${c}"`).join(", ")} FROM "${input.table}"` +
    (where.length ? ` WHERE ${where.map((k, i) => `"${k}" = $${i + 1}`).join(" AND ")}` : "") +
    ` LIMIT $${where.length + 1}`;
  try {
    const { rows } = await getPool().query(sql, [...Object.values(input.filters), input.limit]);
    return { mode: "postgres" as const, table: input.table, count: rows.length, rows };
  } catch (err) {
    throw new Error(`Database query failed: ${err instanceof Error ? err.message : String(err)}`);
  }
}
