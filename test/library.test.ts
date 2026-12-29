import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { saveReport } from '../src/core/report.ts';
import { Library } from '../src/library/index.ts';
import { scanProject } from '../src/library/scan.ts';

// Keyword search only: the tests must not download the model.
const make = () => new Library(new DatabaseSync(':memory:'), () => Promise.reject(new Error('no model')));
const seed = JSON.parse(readFileSync(new URL('../fixtures/blocks.json', import.meta.url), 'utf8'));

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'prior-art-'));
  writeFileSync(join(dir, 'README.md'), '# Demo\n\nPlans weekly study sessions with spaced repetition flashcards.\n');
  writeFileSync(join(dir, '.env'), 'SECRET=hunter2');
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src', 'srs.ts'), '/** Spaced repetition scheduler. */\nexport function nextReview() { const key = "hunter2"; }\n');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test('scan describes a project without copying code or reading hidden files', () => {
  mkdirSync(join(dir, 'www'));
  cpSync(join(dir, 'src', 'srs.ts'), join(dir, 'www', 'srs.ts'));
  const b = scanProject(dir);
  expect(b.name).toBe('Demo');
  expect(b.summary).toMatch(/spaced repetition/);
  expect(b.modules).toEqual([{ name: 'srs', path: 'src/srs.ts', summary: 'Spaced repetition scheduler. Exports: nextReview' }]);
  expect(JSON.stringify(b)).not.toContain('hunter2');
});

test('adding twice updates instead of duplicating', async () => {
  const lib = make();
  await lib.add(dir);
  await lib.add(dir);
  expect(lib.list()).toHaveLength(1);
  expect((await lib.search('spaced repetition')).matches[0]!.block).toBe(lib.list()[0]!.id);
  expect(lib.remove(lib.list()[0]!.id)).toBe(true);
  expect((await lib.search('spaced repetition')).matches).toEqual([]);
});

test('adding does not wait for the model', async () => {
  const lib = new Library(new DatabaseSync(':memory:'), () => new Promise(() => {}));
  await lib.add(dir);
  expect(lib.list()).toHaveLength(1);
});

test('a query finds the project that has the part', async () => {
  const lib = make();
  expect(await lib.import(seed)).toMatch(/keyword only/);
  expect((await lib.search('linear programming basket optimiser')).matches[0]!.block).toBe('meal-planner');
  expect((await lib.search('renovation cost estimate engine')).matches[0]!.block).toBe('home-works');
});

test('saveReport does not replace a report unless told to', () => {
  const file = saveReport(dir, '# One');
  expect(() => saveReport(dir, '# Two')).toThrow('already exists');
  expect(readFileSync(file, 'utf8')).toBe('# One\n');
  saveReport(dir, '# Two', true);
  expect(readFileSync(file, 'utf8')).toBe('# Two\n');
});
