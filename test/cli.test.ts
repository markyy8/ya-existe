import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { langOf } from '../src/core/lang.ts';

const cli = fileURLToPath(new URL('../src/cli/index.ts', import.meta.url));
const offline = new URL('./offline.ts', import.meta.url).href;
const home = mkdtempSync(join(tmpdir(), 'prior-art-'));
const run = (...args: string[]) =>
  spawnSync(process.execPath, ['--import', offline, cli, ...args], {
    encoding: 'utf8',
    env: { ...process.env, PRIOR_ART_HOME: home, GITHUB_TOKEN: '' },
  });

test('an idea without a command is a check, and answers in its language', () => {
  const es = run('horarios de los trenes de Renfe');
  expect(es.stderr).toBe('');
  expect(es.stdout).toMatch(/^Ya existe:[\s\S]*renfe-cli[\s\S]*Ahora elige: 1\) usar/);
  const en = run('Renfe train timetables for the terminal');
  expect(en.stdout).toMatch(/^Already out there:[\s\S]*Now choose: 1\) use/);
}, 30_000);

test('a mistake says what to type instead', () => {
  const r = run('ab');
  expect(r.status).not.toBe(0);
  expect(r.stderr).toMatch(/in quotes[\s\S]*Try: prior-art check/);
}, 30_000);

test('language of an idea', () => {
  expect(langOf('gestionar los gastos', 'en')).toBe('es');
  expect(langOf('a tool to split bills', 'es')).toBe('en');
  expect(langOf('padel', 'es')).toBe('es');
});
