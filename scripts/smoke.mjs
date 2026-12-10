// Smoke test: spawn the built server over stdio, list its tools and call
// query_database + search_files in demo mode. Exits non-zero on failure.
import { spawn } from "node:child_process";

const child = spawn("node", ["dist/index.js"], { stdio: ["pipe", "pipe", "pipe"] });
let buf = "";
let nextId = 1;
const pending = new Map();
child.stdout.on("data", (d) => {
  buf += d.toString();
  let idx;
  while ((idx = buf.indexOf("\n")) !== -1) {
    const line = buf.slice(0, idx);
    buf = buf.slice(idx + 1);
    if (!line.trim()) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  }
});
child.stderr.on("data", (d) => process.stderr.write(d));
function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, resolve);
    setTimeout(() => reject(new Error(`timeout waiting for ${method}`)), 10000);
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}
const fail = (m) => { console.error("SMOKE FAILED:", m); child.kill(); process.exit(1); };
try {
  await send("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "smoke", version: "1.0.0" } });
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  const tools = await send("tools/list");
  const names = (tools.result?.tools ?? []).map((t) => t.name);
  console.log("tools:", names.join(", "));
  for (const want of ["query_database", "search_files", "read_file", "fetch_api"]) {
    if (!names.includes(want)) fail(`missing tool ${want}`);
  }
  const q = await send("tools/call", { name: "query_database", arguments: { table: "users", limit: 2 } });
  const qText = q.result?.content?.[0]?.text ?? "";
  console.log("query_database ->", qText.slice(0, 200));
  if (!qText.includes("Ada Lovelace")) fail("query_database did not return demo user");
  const s = await send("tools/call", { name: "search_files", arguments: { query: "keyboard" } });
  console.log("search_files ->", (s.result?.content?.[0]?.text ?? "").slice(0, 200));
  const f = await send("tools/call", { name: "fetch_api", arguments: { url: "https://jsonplaceholder.typicode.com/todos/1" } });
  console.log("fetch_api ->", (f.result?.content?.[0]?.text ?? "").slice(0, 200));
  const bad = await send("tools/call", { name: "query_database", arguments: { table: "secrets" } });
  if (!bad.result?.isError) fail("invalid table should return isError");
  console.log("invalid input correctly returned an error");
  console.log("SMOKE OK");
  child.kill();
  process.exit(0);
} catch (e) { fail(String(e)); }
