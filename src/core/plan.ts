import { ecosystemOf } from './ecosystem.ts';
import { fold } from './fold.ts';
import { rivalOf } from './rival.ts';
import { type Term, terms } from './text.ts';
import type { Kind, SourceName } from './types.ts';

export type Plan = Record<SourceName, string[]>;

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))];
const join = (ts: Term[]) => ts.map((t) => t.word).join(' ');

/** Drops filler and, if there is enough left, words such as "platform". Keeps a phrase short enough for engines that require every word to match. */
export function compact(phrase: string, max = 4): string {
  const all = terms(phrase);
  const specific = all.filter((t) => !t.generic);
  const words = specific.length > 2 ? specific : [...specific, ...all.filter((t) => t.generic)];
  const kept = new Set(words.slice(0, max));
  return join(all.filter((t) => kept.has(t)));
}

/**
 * Turns a brief and the caller's own phrasings into queries per source.
 * Caller phrasings go first: an agent knows synonyms that the brief does not contain.
 */
export function planQueries(brief: string, phrasings: string[] = [], kinds: Kind[] = [], perSource = 5): Plan {
  const ecosystem = ecosystemOf(brief);
  const all = terms(brief);
  const specific = all.filter((t) => !t.generic);
  // Names such as "Mercadona" identify the subject better than anything else in the brief.
  const key = [...specific.filter((t) => t.proper), ...specific.filter((t) => !t.proper)];
  const base = key.length ? key : all;
  const said = new Set(all.map((t) => t.stem));
  const shapes = (['mcp', 'cli', 'skill'] as const).filter((k) => kinds.includes(k) || said.has(k));
  const short = phrasings.slice(0, 5).map((p) => compact(p));
  const head = base[0]?.word ?? '';
  const pair = join(base.slice(0, 2));
  const subject = base[0]?.proper ? head : pair;

  const text = uniq([
    ...short,
    compact(brief),
    ...shapes.map((s) => `${subject} ${s}`),
    subject,
    pair,
    join(base.slice(0, 3)),
  ]).slice(0, Math.max(perSource, short.length));

  // The MCP registry only matches substrings of a server name, so ask word by word.
  const words = uniq([
    ...base.slice(0, 3).map((t) => t.stem),
    ...phrasings.flatMap((p) => terms(p).filter((t) => !t.generic).slice(0, 2).map((t) => t.stem)),
  ]).filter((w) => w.length > 2);

  // PyPI has no search, so try the names such a package would have.
  const guesses = uniq(
    [head, ...phrasings.flatMap((p) => terms(p).filter((t) => !t.generic).slice(0, 1).map((t) => t.word))]
      .filter((w) => /^[a-z0-9]{3,}$/.test(fold(w)))
      .slice(0, 2)
      .flatMap((w) => [w, `${w}-cli`, `${w}-mcp`, `mcp-${w}`]),
  );

  const inLanguage = ecosystem ? ` language:${ecosystem.github}` : '';
  // Only projects in use: GitHub's own order buries them under newer namesakes. Shorter, because every word must match.
  const rival = rivalOf([brief, ...phrasings]);
  const [first] = text;
  // Only signs or filler words: there is nothing to ask anybody.
  if (!first?.trim() || !subject) return { github: [], npm: [], skills: [], 'mcp-registry': [], pypi: [], community: [] };
  const known = rival ? `${rival} alternative` : first.split(' ').slice(0, 2).join(' ');
  const plan: Plan = {
    github: uniq([first, `${known} stars:>10`, ...text.slice(1)]).slice(0, perSource).map((q) => q + inLanguage),
    npm: text.slice(0, 3),
    skills: uniq([...short, compact(brief), subject]).slice(0, 4),
    'mcp-registry': words.slice(0, 5),
    pypi: guesses,
    // One short file, read whole and scored like the rest.
    community: ['*'],
  };
  for (const source of ecosystem?.without ?? []) plan[source] = [];
  return plan;
}
