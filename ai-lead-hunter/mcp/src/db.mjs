import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

// Ayni degerler MCP_DATABASE_URL yoksa ../.env dosyasindan okunur (parola git'e girmez).
export function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (m) out[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
  }
  return out;
}

export function resolveDatabaseUrl(env = process.env, readEnvFile = defaultReadEnvFile) {
  if (env.MCP_DATABASE_URL) return env.MCP_DATABASE_URL;
  const file = parseEnv(readEnvFile());
  const pw = env.MCP_DB_PASSWORD || file.MCP_DB_PASSWORD;
  if (!pw || pw.startsWith('CHANGE_ME')) {
    throw new Error('MCP_DATABASE_URL veya .env icinde MCP_DB_PASSWORD tanimli degil (bkz. mcp/README.md).');
  }
  const port = env.MCP_DB_PORT || file.MCP_DB_PORT || '55432';
  return `postgres://mcp_reader:${encodeURIComponent(pw)}@127.0.0.1:${port}/leadhunter`;
}

function defaultReadEnvFile() {
  try {
    return readFileSync(fileURLToPath(new URL('../../.env', import.meta.url)), 'utf8');
  } catch {
    return '';
  }
}

// Her sorgu salt okunur transaction'da ve zaman asimiyla calisir.
// Asil koruma veritabaninda: mcp_reader rolunun yalnizca SELECT yetkisi vardir.
export function createPgDb(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 2, statement_timeout: 5000, connectionTimeoutMillis: 5000 });
  return {
    async query(sql, params = []) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN READ ONLY');
        const res = await client.query(sql, params);
        await client.query('COMMIT');
        return res.rows;
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
    end: () => pool.end(),
  };
}
