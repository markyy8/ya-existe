import type { Embed } from '../library/embed.ts';
import type { RetoXEntry } from '../sources/retoX.ts';
import { inTime } from './inTime.ts';
import { sharedWords } from './sharedWords.ts';
import type { RetoXProject } from './types.ts';
import { dot, rememberedVectors, type VectorStore } from './vectors.ts';

/** A sentence model and the lowest score that counts as similar with it. */
export type Meaning = { embed: Embed; model: 'local' | 'cloud'; store?: VectorStore };

/**
 * Lowest score to show a project, by sentence model, and for words alone.
 * Set by reading the results of 37 ideas, half of them with nobody on them.
 */
const CUT = { local: 0.65, cloud: 0.685, words: 0.6 };
/** What sharing every word adds to the similarity of meaning. */
const WORDS = 0.4;
/** Next to a very good match, a middling one is noise. */
const BEHIND = 0.24;

/** "Una app para…" and "con IA" make any two ideas look alike, so compare the rest. */
const WANTING = /^(?:(?:quiero|necesito|i want|i need)\s+)?(?:(?:una?|an?|the|mi|my)\s+)?/i;
const APP_FOR =
  /^(?:app|aplicaci[oó]n|web|p[aá]gina|herramienta|programa|tool|website)\s+(?:web\s+)?(?:para|de|que|to|for|that)\s+/i;
const WITH_AI = /\s+(?:con|usando|with|using)\s+(?:la\s+)?(?:ia|ai|inteligencia artificial)\b/gi;
function subject(text: string): string {
  const rest = text.replace(WANTING, '');
  return (APP_FOR.test(rest) ? rest.replace(APP_FOR, '') : text).replace(WITH_AI, '');
}

/** How close each project is in meaning to the closest phrasing. */
async function meanings(phrasings: string[], projects: RetoXEntry[], { embed, model, store }: Meaning) {
  const texts = projects.map((p) => [p.summary, p.summaryEn].filter((s) => s !== undefined).map(subject));
  const all = [...new Set(texts.flat())];
  const vectors = await rememberedVectors(all, model, embed, store);
  const vectorOf = new Map(all.map((text, i) => [text, vectors[i]!]));
  const asked = await embed(phrasings.map(subject));
  return texts.map((own) => Math.max(...own.flatMap((text) => asked.map((v) => dot(v, vectorOf.get(text)!)))));
}

/** Projects about the same thing, best first. Few or none: a wrong match wastes somebody's time. */
export async function similarProjects(
  phrasings: string[],
  projects: RetoXEntry[],
  meaning?: Meaning,
  max = 5,
): Promise<RetoXProject[]> {
  const texts = projects.map((p) => [p.name, p.summary, p.summaryEn, ...(p.tags ?? [])].join(' '));
  const shared = sharedWords(phrasings, texts);
  // Without a model, or if it fails, words decide alone.
  const close = meaning && (await inTime(meanings(phrasings, projects, meaning)).catch(() => undefined));
  const scored = projects
    .map((project, i) => ({ project, score: close ? close[i]! + WORDS * shared[i]! : shared[i]! }))
    .sort((a, b) => b.score - a.score);

  const best = scored[0]?.score ?? 0;
  const least = Math.max(close ? CUT[meaning!.model] : CUT.words, best - BEHIND);
  return scored
    .filter(({ score }) => score >= least)
    .slice(0, max)
    .map(({ project: { slug: _slug, summaryEn: _summaryEn, tags: _tags, ...shown }, score }) => (
      { ...shown, similarity: Math.round(score * 100) / 100 }
    ));
}
