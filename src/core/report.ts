import { mkdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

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
