#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { config } from "./config.js";
import { createServer } from "./server.js";

const server = createServer();
const transport = new StdioServerTransport();
await server.connect(transport);
console.error(
  `[mcp-server-toolkit] running over stdio — mode: ${config.demoMode ? "demo (in-memory data, no Postgres)" : "postgres"}, workspace: ${config.workspaceDir}`,
);
