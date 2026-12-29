import { check, type Deps, findRetoX } from '../src/core/check.ts';
import { rivalOf } from '../src/core/rival.ts';
import { isShouted, plainText, terms } from '../src/core/text.ts';
import type { Candidate, Evidence, Kind, RetoXProject, SourceName, Way } from '../src/core/types.ts';
import { dot } from '../src/core/vectors.ts';
import type { Embed } from '../src/library/embed.ts';
import { LOCAL, order, type Scored, type Weak } from './order.ts';
import { needsTranslation, type Translate, translateIdea, withoutVerbs } from './translate.ts';

export type Models = { translate: () => Promise<Translate>; embed: () => Promise<Embed> };

/** What the reader can do with a result. */
export type Use = 'run' | 'build' | 'learn';
const USE: Record<Kind, Use> = {
  mcp: 'run', cli: 'run', skill: 'run', library: 'build', api: 'build', repo: 'learn', app: 'learn',
};

/** The evidence comes as each source gives it: what is missing is unknown, and 0 is 0. */
export type Match = Evidence & {
  name: string;
  url: string;
  description: string;
  kind: Kind;
  use: Use;
  /** What its kind, licence and state allow. */
  ways: Way[];
  source: SourceName;
  /** On the list anyone can add to, community/tools.json. */
  community: boolean;
  close: boolean;
  /** Just as similar as a close one, but stopped or hardly used. */
  weak?: Weak;
  similarity: number;
  /** Its own site, when it is not the code. */
  homepage?: string;
  install?: string;
};
export type IdeaResult = {
  idea: string;
  english: string;
  matches: Match[];
  /** Missing when the page could not be read. */
  retoX?: RetoXProject[];
  incomplete: string[];
  /** The translation or the comparison failed, so the answer is worse than usual and must not be remembered. */
  degraded?: true;
};

/** npm sometimes returns a README's first badge as the description. */
const plain = (s: string) => s.replace(/!?\[[^\]]*\]\([^)]*\)?/g, '').replace(/[[\]]/g, '').trim();
/** skills.sh gives no description, only the author. */
const onlyName = (c: Candidate) => c.source === 'skills' && c.description.startsWith('Agent skill from');
const textOf = (c: Candidate) => {
  const name = c.name.replace(/^.*\//, '').replace(/[-_]/g, ' ');
  return onlyName(c) ? name : `${name}. ${c.description}`;
};
/** Two or three words that repeat the idea look closer than a whole description, and say less. */
const NAME_ONLY = 0.9;

const MAX_IDEA = 200;
const param = (url: URL, name: string) => plainText(url.searchParams.get(name) ?? '');
const fits = (text: string) => text.length >= 3 && text.length <= MAX_IDEA;

/** What to search: the idea and, if the reader corrected the translation, their own English. */
export type Question = { idea: string; english?: string };

/** Reads ?q= and the optional ?en=. Undefined if one is too short or too long to search. */
export function readQuestion(url: URL): Question | undefined {
  const idea = param(url, 'q');
  const english = param(url, 'en');
  if (!fits(idea) || (url.searchParams.has('en') && !fits(english))) return undefined;
  return { idea, ...(english && { english }) };
}

/** The same question always gets the same key, whatever its capitals. */
export const questionKey = ({ idea, english = '' }: Question) =>
  new URLSearchParams({ q: idea.toLowerCase(), en: english.toLowerCase() }).toString();

const toMatch = ({ candidate: c, similarity, close, weak }: Scored): Match => {
  const { installs, licenseIdentified, ...evidence } = c.evidence;
  return {
    ...evidence,
    name: c.name,
    url: c.url,
    description: plain(c.description),
    kind: c.kind,
    use: USE[c.kind],
    ways: c.ways,
    source: c.source,
    community: evidence.checked !== undefined,
    close,
    ...(weak && { weak }),
    similarity: Math.round(similarity * 100) / 100,
    ...(c.homepage && { homepage: c.homepage }),
    ...(c.install && { install: c.install }),
    ...(installs !== undefined && { installs }),
    ...(licenseIdentified === false && { licenseIdentified }),
  };
};

/** With the idea in two languages, the hundred texts that the model on Cloudflare takes in one call. */
const MOST = 98;

export async function lookUp(question: Question, deps: Deps, models: Models, cut = LOCAL): Promise<IdeaResult> {
  const { idea } = question;
  const retoX = findRetoX([idea], deps);
  let degraded = false as boolean;
  const translate = () => models.translate().then((t) => translateIdea(idea, t)).catch(() => {
    degraded = true;
    return idea;
  });
  const english = question.english ?? (needsTranslation(idea) ? await translate() : idea);

  const said = terms(isShouted(idea) ? idea.toLowerCase() : idea);
  const brand = said.find((t) => t.proper);
  // A name such as "Renfe" finds more alone. Then English, for most catalogues, and the idea as it was written.
  const phrasings = [...(brand ? [brand.word] : []), english, withoutVerbs(idea)];
  // Already translated here, and Reto X is asked above with the idea as it was written.
  const found = await check(english, { phrasings, limit: MOST, perSource: 3, retoX: false }, { ...deps, translate: undefined });

  // Words get candidates in; meaning decides which ones stay and in what order.
  const similarities = await models.embed()
    .then((embed) => embed([english, idea, ...found.candidates.map(textOf)]))
    .then(([inEnglish, asWritten, ...own]) => own.map((v, i) => {
      const similarity = Math.max(dot(inEnglish!, v), dot(asWritten!, v));
      return onlyName(found.candidates[i]!) ? similarity * NAME_ONLY : similarity;
    }))
    .catch(() => {
      degraded = true;
      return undefined;
    });
  const wanted = { idea, brand: brand?.stem, rival: rivalOf([idea, english]) !== undefined, kinds: said.map((t) => t.stem) };
  // Without meaning there are only words, and those are measured with the local cutoffs.
  const matches = (similarities
    ? order(found.candidates, similarities, cut, wanted)
    : order(found.candidates, found.candidates.map((c) => c.relevance * 0.6), LOCAL, wanted))
    .slice(0, 15).map(toMatch);

  const people = await retoX;
  return { idea, english, matches, ...(people && { retoX: people }), incomplete: found.incomplete, ...(degraded ? { degraded: true as const } : {}) };
}
