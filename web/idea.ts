import { check, type Deps, findRetoX } from '../src/core/check.ts';
import { terms, tokens } from '../src/core/text.ts';
import type { Candidate, Kind, RetoXProject, Way } from '../src/core/types.ts';
import { dot } from '../src/core/vectors.ts';
import type { Embed } from '../src/library/embed.ts';
import { needsTranslation, type Translate, translateIdea, withoutVerbs } from './translate.ts';

export type Models = { translate: () => Promise<Translate>; embed: () => Promise<Embed> };

/** What the reader can do with a result. */
export type Use = 'run' | 'build' | 'learn';
const USE: Record<Kind, Use> = {
  mcp: 'run', cli: 'run', skill: 'run', library: 'build', api: 'build', repo: 'learn', app: 'learn',
};

export type Match = {
  name: string;
  url: string;
  description: string;
  kind: Kind;
  use: Use;
  /** What its kind, licence and state allow. */
  ways: Way[];
  close: boolean;
  similarity: number;
  install?: string;
  stars?: number;
  weeklyDownloads?: number;
  lastActivity?: string;
  license?: string;
  /** When someone from the community last tried it. */
  checked?: string;
};
export type IdeaResult = {
  idea: string;
  english: string;
  matches: Match[];
  /** Missing when the page could not be read. */
  retoX?: RetoXProject[];
  incomplete: string[];
};

/** Lowest similarity to show a result, and to call it close. Each sentence model needs its own. */
export type Cutoffs = {
  related: number;
  close: number;
  /** Naming the same brand is already half the match. */
  brand: number;
};
/** For the local model. Calibrated by hand on Spanish ideas. */
export const LOCAL: Cutoffs = { related: 0.42, close: 0.6, brand: 0.35 };

/** npm sometimes returns a README's first badge as the description. */
const plain = (s: string) => s.replace(/!?\[[^\]]*\]\([^)]*\)?/g, '').replace(/[[\]]/g, '').trim();
const textOf = (c: Candidate) => {
  const name = c.name.replace(/^.*\//, '').replace(/[-_]/g, ' ');
  // skills.sh gives no description, only the author.
  return c.source === 'skills' && c.description.startsWith('Agent skill from') ? name : `${name}. ${c.description}`;
};

const MAX_IDEA = 200;

/** The idea in ?q=, or undefined if it is too short or too long to search. */
export function readIdea(url: URL): string | undefined {
  const idea = (url.searchParams.get('q') ?? '').replace(/\s+/g, ' ').trim();
  return idea.length >= 3 && idea.length <= MAX_IDEA ? idea : undefined;
}

export async function lookUp(idea: string, deps: Deps, models: Models, cut = LOCAL): Promise<IdeaResult> {
  const retoX = findRetoX([idea], deps);
  let english = idea;
  if (needsTranslation(idea)) {
    english = await models.translate().then((t) => translateIdea(idea, t)).catch(() => idea);
  }
  const phrasings = english.toLowerCase() === idea.toLowerCase() ? [] : [withoutVerbs(idea)];
  // "Renfe" or "Mercadona": people look for tools that work with it, and those call themselves "renfe-cli".
  const brand = terms(idea).find((t) => t.proper);
  if (brand) phrasings.push(`${brand.word} cli`);
  // Already translated here, and Reto X is asked above with the idea as it was written.
  const searching = { ...deps, translate: undefined };
  const found = await check(english, { phrasings, limit: 40, perSource: brand ? 4 : 3, retoX: false }, searching);
  const onBrand = (c: Candidate) => {
    const words = tokens([c.name, c.description, ...(c.keywords ?? [])].join(' '));
    return brand !== undefined && words.some((w) => w.includes(brand.stem));
  };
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
      const { stars, weeklyDownloads, lastActivity, license, checked } = c.evidence;
      return {
        name: c.name, url: c.url, description: plain(c.description), kind: c.kind, use: USE[c.kind], ways: c.ways,
        close: similarity >= cut.close, similarity: Math.round(similarity * 100) / 100,
        install: c.install, stars, weeklyDownloads, lastActivity, license, checked,
      };
    });

  const people = await retoX;
  return { idea, english, matches, ...(people && { retoX: people }), incomplete: found.incomplete };
}
