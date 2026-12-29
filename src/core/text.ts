const STOP = new Set(
  `a an and any are as at be before by can do does for from get has have help i in into is it its let lets
  me my of on or our so some something that the their them then these they this to up us use used using want
  was we when where which who will with without would you your records gets gives
  el la los las un una de del en y o para por con que mi mis al se quiero necesito
  te tu tus su sus si ya no lo le les es son hay como cuando donde entre sobre desde hasta mas muy esto eso esta este
  dice decir hacer haga llevar tener tengo tiene existe ayuda ayude sirve permite pueda puedo cada todo todos algo alguien`.split(/\s+/),
);

/** Words that say what shape a thing has, not what it is about. They count, but much less. */
const GENERIC = new Set(
  `mcp server cli tool app application api agent ai skill library package search build create make install find index
  code project github python typescript javascript node npm web online assistant query read data
  buscar crear aplicacion herramienta pagina sitio ia proyecto`.split(/\s+/),
);

export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Light stemming: enough to match "tickets" with "ticket" and "estimating" with "estimate". */
export function stem(word: string): string {
  if (word.length > 5 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 6 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 4 && /(ches|shes|sses|xes)$/.test(word)) return word.slice(0, -2);
  const one = word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
  return one.length > 5 && one.endsWith('e') ? one.slice(0, -1) : one;
}

const splitWords = (s: string) => s.match(/[\p{L}\p{N}]+/gu) ?? [];

/** Stemmed words of any text. camelCase is split too, so "RenfeCli" matches "renfe". */
export function tokens(s: string): string[] {
  return splitWords(s.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')).map((w) => stem(fold(w)));
}

export type Term = { word: string; stem: string; generic: boolean; proper: boolean };

/** Meaningful words of a brief, in order, without duplicates. */
export function terms(brief: string): Term[] {
  const seen = new Set<string>();
  const out: Term[] = [];
  for (const m of brief.matchAll(/[\p{L}\p{N}]+/gu)) {
    const raw = m[0];
    const word = fold(raw);
    const st = stem(word);
    if (word.length < 2 || STOP.has(word) || seen.has(st)) continue;
    seen.add(st);
    const generic = GENERIC.has(word) || GENERIC.has(st);
    const sentenceStart = m.index === 0 || /[.!?:]\s*$/.test(brief.slice(0, m.index));
    out.push({ word, stem: st, generic, proper: !generic && !sentenceStart && /^\p{Lu}/u.test(raw) });
  }
  return out;
}

/** Third-party text goes to an agent, so strip control characters and cap the length. */
export function clean(s: unknown, max = 280): string {
  if (typeof s !== 'string') return '';
  const t = s.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}
