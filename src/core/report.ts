import { mkdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { BlockMatch, Candidate, CheckResult } from './types.ts';

/** Writes docs/prior-art.md. An existing report is only replaced when asked. */
export function saveReport(projectPath: string, markdown: string, overwrite = false): string {
  const root = realpathSync(resolve(projectPath));
  if (!statSync(root).isDirectory()) throw new Error(`${projectPath} is not a folder`);
  const file = join(root, 'docs', 'prior-art.md');
  mkdirSync(join(root, 'docs'), { recursive: true });
  try {
    writeFileSync(file, markdown.trimEnd() + '\n', { flag: overwrite ? 'w' : 'wx' });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') throw new Error(`${file} already exists. Pass overwrite to replace it.`, { cause: e });
    throw e;
  }
  return file;
}

const compact = (n: number) => Intl.NumberFormat('en', { notation: 'compact' }).format(n);

export function evidenceText(c: Candidate): string {
  const e = c.evidence;
  return [
    e.stars !== undefined && `${compact(e.stars)} stars`,
    e.weeklyDownloads !== undefined && `${compact(e.weeklyDownloads)} downloads/week`,
    e.installs !== undefined && `${compact(e.installs)} installs`,
    e.lastActivity && `active ${e.lastActivity.slice(0, 10)}`,
    e.license ?? 'licence unknown',
    e.archived && 'ARCHIVED',
  ].filter(Boolean).join(' · ');
}

export function candidatesText(candidates: Candidate[]): string {
  return candidates
    .map((c, i) =>
      [
        `${String(i + 1).padStart(2)}. ${c.name}  [${c.kinds.filter((k) => k !== 'repo' || c.kinds.length === 1).join(', ')}]  ${c.score.toFixed(2)}`,
        c.description && `    ${c.description}`,
        `    ${evidenceText(c)}`,
        `    ${c.url}${c.homepage ? `  (${c.homepage})` : ''}`,
        c.install && `    ${c.install}`,
      ].filter(Boolean).join('\n'),
    )
    .join('\n\n');
}

export const blocksText = (blocks: BlockMatch[]) =>
  blocks.map((b) => `  ${b.block}${b.module ? ` / ${b.module}` : ''}  (${b.path})  ${b.score.toFixed(2)}\n    ${b.summary}`).join('\n');

export function checkText(r: CheckResult): string {
  return [
    r.candidates.length ? `Already out there:\n\n${candidatesText(r.candidates)}` : 'Nothing close found in these sources.',
    r.ownBlocks.length && `From your own projects:\n\n${blocksText(r.ownBlocks)}`,
    r.warnings.length && r.warnings.map((w) => `Note: ${w}`).join('\n'),
  ].filter(Boolean).join('\n\n');
}
