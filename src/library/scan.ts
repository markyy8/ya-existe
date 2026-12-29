import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';
import { clean } from '../core/text.ts';
import type { Block, BlockModule } from '../core/types.ts';

const SKIP = new Set(
  'node_modules dist build out target vendor coverage venv __pycache__ test tests fixtures assets public static'.split(' '),
);
const CODE = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.py', '.go', '.rs', '.kt', '.swift', '.sql']);
const MAX_FILES = 400;
const MAX_BYTES = 300_000;

const read = (file: string) =>
  existsSync(file) && statSync(file).isFile() && statSync(file).size <= MAX_BYTES ? readFileSync(file, 'utf8') : '';

/** First real paragraph of a Markdown file. */
export function firstParagraph(md: string): string {
  const body = md.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/```[\s\S]*?```/g, '').replace(/<!--[\s\S]*?-->/g, '');
  for (const part of body.split(/\r?\n\s*\r?\n/)) {
    const lines = part.split(/\r?\n/).filter((l) => !/^\s*(#|<|!\[|\[!|[-*|>]|\d+\.|@)/.test(l));
    const text = lines.join(' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').trim();
    if (text.length > 30) return clean(text, 400);
  }
  return '';
}

/** Leading comment or docstring of a source file. */
export function headComment(src: string): string {
  const s = src.replace(/^#!.*\r?\n/, '').replace(/^\s*(['"])use \w+\1;?/, '').trimStart();
  const block = s.match(/^\/\*\*?([\s\S]*?)\*\//) ?? s.match(/^(?:"""|''')([\s\S]*?)(?:"""|''')/);
  const text = block?.[1] ?? s.match(/^(?:(?:\/\/|#|--).*(?:\r?\n|$))+/)?.[0] ?? '';
  return clean(text.replace(/^\s*(\/\/+|#+|--+|\*)\s?/gm, ' ').replace(/[=─-]{3,}/g, ' '), 200);
}

function exportsOf(src: string, ext: string): string[] {
  const re =
    ext === '.py'
      ? /^(?:async )?(?:def|class) ([A-Za-z]\w*)/gm
      : /^export (?:default )?(?:async )?(?:function|const|class) ([A-Za-z]\w*)/gm;
  return [...src.matchAll(re)].map((m) => m[1]!).slice(0, 12);
}

function* walk(dir: string, budget: { left: number }): Generator<string> {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (budget.left <= 0) return;
    // Hidden files are where credentials live, and links can lead out of the project.
    if (e.name.startsWith('.') || e.isSymbolicLink() || SKIP.has(e.name.toLowerCase())) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) yield* walk(full, budget);
    else if (CODE.has(extname(e.name)) && !/\.(test|spec|d|min|config)\.\w+$/.test(e.name)) {
      budget.left--;
      yield full;
    }
  }
}

/** Reads a local project into a Block. Stores summaries and names only, never source code. */
export function scanProject(dir: string): Block {
  const root = realpathSync(resolve(dir));
  if (!statSync(root).isDirectory()) throw new Error(`${dir} is not a folder`);
  const posix = (f: string) => relative(root, f).replaceAll('\\', '/');

  let pkg: { name?: unknown; description?: unknown; keywords?: unknown } = {};
  try {
    pkg = JSON.parse(read(join(root, 'package.json')) || '{}');
  } catch {
    // A broken manifest should not stop the docs from being indexed.
  }
  const py = read(join(root, 'pyproject.toml'));
  const pyField = (k: string) => py.match(new RegExp(`^${k}\\s*=\\s*"([^"]+)"`, 'm'))?.[1];
  const readme = read(join(root, 'README.md'));
  const agents = read(join(root, 'AGENTS.md'));
  const title = clean(readme.match(/^#\s+(.+)$/m)?.[1]?.replace(/[*_`]|<[^>]+>/g, ''), 80);
  const id = basename(root).toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const modules: BlockModule[] = [];
  const docs = join(root, 'docs');
  if (existsSync(docs)) {
    for (const f of readdirSync(docs).filter((n) => n.endsWith('.md')).slice(0, 30)) {
      const summary = firstParagraph(read(join(docs, f)));
      if (summary) modules.push({ name: f.replace(/\.md$/, ''), path: `docs/${f}`, summary });
    }
  }
  const budget = { left: MAX_FILES };
  for (const file of walk(root, budget)) {
    const src = read(file);
    const comment = headComment(src);
    const names = exportsOf(src, extname(file));
    if (!comment && !names.length) continue;
    const summary = [comment, names.length ? `Exports: ${names.join(', ')}` : ''].filter(Boolean).join(' ');
    const name = basename(file, extname(file));
    // Apps often carry copies of the same file per platform; one entry is enough.
    if (modules.some((m) => m.name === name && m.summary === summary)) continue;
    modules.push({ name, path: posix(file), summary });
  }

  return {
    id,
    path: root,
    name: title || (typeof pkg.name === 'string' && pkg.name) || pyField('name') || id,
    summary: clean(pkg.description, 400) || pyField('description') || firstParagraph(readme) || firstParagraph(agents),
    modules,
    tags: Array.isArray(pkg.keywords) ? pkg.keywords.filter((k): k is string => typeof k === 'string') : [],
    updatedAt: new Date().toISOString(),
  };
}
