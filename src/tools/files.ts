import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";

/** Resolve `relative` inside the workspace dir; reject any path escape. */
export function resolveInWorkspace(relative: string): string {
  const root = path.resolve(config.workspaceDir);
  const resolved = path.resolve(root, relative);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error(`Path "${relative}" escapes the workspace directory.`);
  }
  return resolved;
}

async function walk(dir: string, out: string[] = []): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out; // missing dir => empty result, not a crash
  }
  for (const e of entries) {
    if (e.name.startsWith(".")) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) await walk(full, out);
    else if (e.isFile()) out.push(full);
  }
  return out;
}

export async function searchFiles(query: string, subPath: string, maxResults: number) {
  const root = resolveInWorkspace(subPath);
  const files = await walk(root);
  const needle = query.toLowerCase();
  const matches: { path: string; snippet: string }[] = [];
  for (const file of files) {
    let text: string;
    try {
      text = await readFile(file, "utf8");
    } catch {
      continue; // unreadable / binary — skip
    }
    const idx = text.toLowerCase().indexOf(needle);
    if (idx === -1 && !path.basename(file).toLowerCase().includes(needle)) continue;
    const start = Math.max(0, idx - 60);
    matches.push({
      path: path.relative(path.resolve(config.workspaceDir), file),
      snippet: idx === -1 ? "(filename match)" : text.slice(start, start + 200).replace(/\s+/g, " "),
    });
    if (matches.length >= maxResults) break;
  }
  return { query, count: matches.length, results: matches };
}

export async function readWorkspaceFile(relative: string, maxChars: number) {
  const file = resolveInWorkspace(relative);
  let info;
  try {
    info = await stat(file);
  } catch {
    throw new Error(`File not found: "${relative}"`);
  }
  if (!info.isFile()) throw new Error(`"${relative}" is not a file.`);
  const text = await readFile(file, "utf8");
  return {
    path: relative,
    size: info.size,
    truncated: text.length > maxChars,
    content: text.slice(0, maxChars),
  };
}
