import { check } from '../src/core/check.ts';
import type { FetchJson } from '../src/core/http.ts';
import { terms, tokens } from '../src/core/text.ts';
import type { Candidate, Kind } from '../src/core/types.ts';
import type { Embed } from '../src/library/embed.ts';
import { needsTranslation, type Translate } from './translate.ts';

export type Models = { translate: () => Promise<Translate>; embed: () => Promise<Embed> };

/** What the reader can do with a result. */
export type Use = 'run' | 'build' | 'learn';
const USE: Record<Kind, Use> = { mcp: 'run', cli: 'run', skill: 'run', library: 'build', repo: 'learn', app: 'learn' };

export type Match = {
  name: string;
  url: string;
  description: string;
  kind: Kind;
  use: Use;
  close: boolean;
  similarity: number;
  install?: string;
  stars?: number;
  weeklyDownloads?: number;
  lastActivity?: string;
  license?: string;
};
export type IdeaResult = { idea: string; english: string; matches: Match[]; incomplete: string[] };

/** Lowest similarity to show a result, and to call it close. Each sentence model needs its own. */
export type Cutoffs = { related: number; close: number; /** Naming the same brand is already half the match. */ brand: number };
/** For the local model. Calibrated by hand on Spanish ideas. */
export const LOCAL: Cutoffs = { related: 0.42, close: 0.6, brand: 0.35 };

const dot = (a: Float32Array, b: Float32Array) => a.reduce((sum, x, i) => sum + x * b[i]!, 0);
/** npm sometimes returns a README's first badge as the description. */
const plain = (s: string) => s.replace(/!?\[[^\]]*\]\([^)]*\)?/g, '').replace(/[[\]]/g, '').trim();
const textOf = (c: Candidate) => {
  const name = c.name.replace(/^.*\//, '').replace(/[-_]/g, ' ');
  // skills.sh gives no description, only the author.
  return c.source === 'skills' && c.description.startsWith('Agent skill from') ? name : `${name}. ${c.description}`;
};

export async function lookUp(idea: string, fetchJson: FetchJson, models: Models, cut = LOCAL): Promise<IdeaResult> {
  let english = idea;
  if (needsTranslation(idea)) {
    english = await models.translate().then((t) => t(idea)).catch(() => idea);
  }
  const phrasings = english.toLowerCase() === idea.toLowerCase() ? [] : [idea];
  // "Renfe" or "Mercadona": people look for tools that work with it, and those call themselves "renfe-cli".
  const brand = terms(idea).find((t) => t.proper);
  if (brand) phrasings.push(`${brand.word} cli`);
  const found = await check(english, { phrasings, limit: 40, perSource: brand ? 4 : 3 }, { fetchJson });
  const onBrand = (c: Candidate) => brand !== undefined && tokens([c.name, c.description, ...(c.keywords ?? [])].join(' ')).some((t) => t.includes(brand.stem));
  // A capital letter is not always a brand, so only insist on it when several results agree.
  const insist = found.candidates.filter(onBrand).length >= 3;

  // Words get candidates in; meaning decides which ones stay and in what order.
  const vectors = await models.embed()
    .then((embed) => embed([english, idea, ...found.candidates.map(textOf)]))
    .catch(() => undefined);
  const scored = found.candidates.map((c, i) => {
    const v = vectors?.[i + 2];
    const similarity = v ? Math.max(dot(vectors![0]!, v), dot(vectors![1]!, v)) : c.relevance * 0.6;
    const rank = 0.5 * similarity + 0.3 * c.relevance + 0.2 * c.quality;
    return { c, similarity, rank, keep: insist ? onBrand(c) && similarity >= cut.brand : similarity >= cut.related };
  });
  const matches = scored
    .filter((s) => s.keep)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 15)
    .map(({ c, similarity }): Match => {
      const { stars, weeklyDownloads, lastActivity, license } = c.evidence;
      return {
        name: c.name, url: c.url, description: plain(c.description), kind: c.kind, use: USE[c.kind],
        close: similarity >= cut.close, similarity: Math.round(similarity * 100) / 100,
        install: c.install, stars, weeklyDownloads, lastActivity, license,
      };
    });

  const incomplete = found.warnings.filter((w) => w.includes('results are incomplete')).map((w) => w.split(':')[0]!);
  return { idea, english, matches, incomplete: [...new Set(incomplete)] };
}
