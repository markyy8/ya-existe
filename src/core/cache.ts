import type { DatabaseSync } from 'node:sqlite';
import { openDb } from './home.ts';

export const DAY = 24 * 60 * 60 * 1000;

export class HttpCache {
  private db: DatabaseSync;
  constructor(db: DatabaseSync = openDb('cache.db')) {
    this.db = db;
    db.exec('CREATE TABLE IF NOT EXISTS http (url TEXT PRIMARY KEY, status INTEGER, body TEXT, at INTEGER)');
    db.prepare('DELETE FROM http WHERE at < ?').run(Date.now() - 7 * DAY);
  }
  get(url: string, ttl = DAY): { status: number; body: string } | undefined {
    const row = this.db.prepare('SELECT status, body FROM http WHERE url = ? AND at > ?').get(url, Date.now() - ttl);
    return row as { status: number; body: string } | undefined;
  }
  set(url: string, status: number, body: string) {
    this.db.prepare('INSERT OR REPLACE INTO http VALUES (?, ?, ?, ?)').run(url, status, body, Date.now());
  }
}
