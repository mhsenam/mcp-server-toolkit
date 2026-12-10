import { config } from "../config.js";

/** Mock responses used in demo mode (no network, no API key). */
const MOCK_RESPONSES: Record<string, unknown> = {
  "jsonplaceholder.typicode.com/todos/1": {
    userId: 1, id: 1, title: "delectus aut autem (demo)", completed: false,
  },
  "jsonplaceholder.typicode.com/users/1": {
    id: 1, name: "Leanne Graham (demo)", username: "Bret", email: "Sincere@april.biz",
  },
};

export async function fetchApi(url: string) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") {
    throw new Error("Only https:// URLs are allowed.");
  }
  if (config.demoMode) {
    const key = `${parsed.hostname}${parsed.pathname}`;
    const mock = MOCK_RESPONSES[key];
    if (!mock) {
      throw new Error(
        `Demo mode: no mock response for ${parsed.hostname}${parsed.pathname}. ` +
          `Mocked paths: /todos/1 and /users/1 on jsonplaceholder.typicode.com. ` +
          `Set DATABASE_URL / run in real mode to fetch other URLs.`,
      );
    }
    return { mode: "demo" as const, url, status: 200, data: mock };
  }
  if (!config.apiAllowlist.includes(parsed.hostname.toLowerCase())) {
    throw new Error(
      `Host "${parsed.hostname}" is not allow-listed. Allowed: ${config.apiAllowlist.join(", ")} (set API_ALLOWLIST to change).`,
    );
  }
  const res = await fetch(url, { signal: AbortSignal.timeout(config.apiTimeoutMs) });
  const text = await res.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    data = text.slice(0, 5000);
  }
  if (!res.ok) throw new Error(`Upstream request failed: HTTP ${res.status}`);
  return { mode: "live" as const, url, status: res.status, data };
}
