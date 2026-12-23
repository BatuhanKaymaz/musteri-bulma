#!/usr/bin/env node
// AI Lead Hunter MCP sunucusu (stdio). stdout protokole aittir; gunluk stderr'e yazilir.
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createPgDb, resolveDatabaseUrl } from './src/db.mjs';
import { createServer } from './src/server.mjs';

try {
  const db = createPgDb(resolveDatabaseUrl());
  const server = createServer(db);
  await server.connect(new StdioServerTransport());
  process.on('SIGINT', () => db.end().finally(() => process.exit(0)));
  console.error('lead-hunter MCP hazir (salt okunur).');
} catch (e) {
  console.error(`lead-hunter MCP baslatilamadi: ${e.message}`);
  process.exit(1);
}
