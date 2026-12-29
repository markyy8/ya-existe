import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const homeDir = () => process.env.PRIOR_ART_HOME ?? join(homedir(), '.prior-art');

export function openDb(file: string): DatabaseSync {
  mkdirSync(homeDir(), { recursive: true });
  const db = new DatabaseSync(join(homeDir(), file));
  // The CLI and an agent's MCP server may use the same file at once.
  db.exec('PRAGMA busy_timeout = 3000; PRAGMA journal_mode = WAL;');
  return db;
}
