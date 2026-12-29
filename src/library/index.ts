import type { DatabaseSync } from 'node:sqlite';
import { openDb } from '../core/home.ts';
import { inTime } from '../core/inTime.ts';
import { terms, tokens } from '../core/text.ts';
import type { Block, BlockMatch } from '../core/types.ts';
import { type Embed, localEmbedder, MODEL } from './embed.ts';
import { scanProject } from './scan.ts';

type Row = { block: string; module: string | null; path: string; summary: string; text: string; vec: Uint8Array | null };

const NO_MODEL = 'Local embedding model unavailable: your own blocks were matched by keyword only.';
const MIN_SCORE = 0.25;

const entriesOf = (block: Block) => [
  {
    module: null,
    path: block.path,
    summary: block.summary,
    text: `${block.name}. ${block.summary} ${block.tags.join(', ')}`,
  },
  ...block.modules.map((m) => ({
    module: m.name,
    path: m.path,
    summary: m.summary,
    text: `${block.name}: ${m.name}. ${m.summary}`,
  })),
];

export class Library {
  private db: DatabaseSync;
  private embedder: () => Promise<Embed>;

  constructor(db: DatabaseSync = openDb('library.db'), embedder: () => Promise<Embed> = localEmbedder) {
    this.db = db;
    this.embedder = embedder;
    db.exec(`
      CREATE TABLE IF NOT EXISTS blocks (id TEXT PRIMARY KEY, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS entries (
        block TEXT NOT NULL, module TEXT, path TEXT NOT NULL, summary TEXT NOT NULL, text TEXT NOT NULL,
        vec BLOB, model TEXT
      );
      CREATE INDEX IF NOT EXISTS entries_block ON entries (block);`);
  }

  /**
   * Indexes a project folder and returns at once. The first time, the model takes minutes to download, longer than
   * an MCP client waits, so vectors come later in `ready`, with a warning when only keyword search will work.
   */
  async add(path: string): Promise<{ block: Block; ready: Promise<string | undefined> }> {
    const block = scanProject(path);
    const clash = this.list().find((b) => b.id === block.id && b.path !== block.path);
    if (clash) block.id += `-${this.list().filter((b) => b.id.startsWith(block.id)).length + 1}`;
    const again = this.list().find((b) => b.path === block.path);
    if (again) block.id = again.id;
    this.write(block);
    return { block, ready: this.save(block) };
  }

  async import(blocks: Partial<Block>[]): Promise<string | undefined> {
    let warning: string | undefined;
    for (const b of blocks) {
      if (!b.id || !b.name) throw new Error('Every block needs an id and a name');
      warning = await this.save({
        path: b.id, summary: '', modules: [], tags: [], updatedAt: new Date().toISOString(),
        ...b, id: b.id, name: b.name,
      });
    }
    return warning;
  }

  list(): Block[] {
    return this.db.prepare('SELECT json FROM blocks ORDER BY id').all().map((r) => JSON.parse(r.json as string));
  }

  remove(id: string): boolean {
    this.db.prepare('DELETE FROM entries WHERE block = ?').run(id);
    return this.db.prepare('DELETE FROM blocks WHERE id = ?').run(id).changes > 0;
  }

  private async vectors(texts: string[]): Promise<{ vecs?: Float32Array[]; warning?: string }> {
    try {
      const embed = await this.embedder();
      return { vecs: await embed(texts) };
    } catch {
      return { warning: NO_MODEL };
    }
  }

  private async save(block: Block): Promise<string | undefined> {
    const entries = entriesOf(block);
    const { vecs, warning } = await this.vectors(entries.map((e) => e.text));
    this.write(block, vecs);
    return warning;
  }

  private write(block: Block, vecs?: Float32Array[]) {
    const entries = entriesOf(block);
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.remove(block.id);
      this.db.prepare('INSERT INTO blocks VALUES (?, ?)').run(block.id, JSON.stringify(block));
      const insert = this.db.prepare('INSERT INTO entries VALUES (?, ?, ?, ?, ?, ?, ?)');
      entries.forEach((e, i) => {
        const v = vecs?.[i];
        insert.run(block.id, e.module, e.path, e.summary, e.text, v ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : null, v ? MODEL : null);
      });
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  async search(query: string, limit = 5): Promise<{ matches: BlockMatch[]; warning?: string }> {
    const rows = this.db.prepare('SELECT * FROM entries').all() as unknown as Row[];
    if (!rows.length) return { matches: [] };
    const wanted = terms(query);
    const { vecs, warning } = await inTime(this.vectors([query]), 6_000).catch(() => ({ vecs: undefined, warning: NO_MODEL }));
    const q = vecs?.[0];
    const paths = new Map(this.list().map((b) => [b.id, b.path]));
    const matches = rows
      .map((r) => {
        const has = new Set(tokens(r.text));
        const hits = wanted.filter((t) => has.has(t.stem)).length;
        const keyword = wanted.length ? hits / Math.min(wanted.length, 5) : 0;
        const meaning = q && r.vec ? cosine(q, r.vec) : undefined;
        const score = meaning === undefined ? Math.min(1, keyword) : 0.7 * meaning + 0.3 * Math.min(1, keyword);
        return {
          block: r.block, blockPath: paths.get(r.block) ?? '', module: r.module ?? undefined,
          path: r.path, summary: r.summary, score: Math.round(score * 100) / 100,
        };
      })
      .filter((m) => m.score >= MIN_SCORE)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
    return { matches, warning };
  }
}

/** Both vectors are normalised, so the dot product is the cosine. */
function cosine(a: Float32Array, blob: Uint8Array): number {
  const b = new Float32Array(blob.slice().buffer);
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i]! * (b[i] ?? 0);
  return sum;
}
