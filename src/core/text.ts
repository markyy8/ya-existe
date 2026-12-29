import { fold } from './fold.ts';
import { isPlace } from './places.ts';

const STOP = new Set(
  `a an and any are as at be before by can do does for from get has have help i in into is it its let lets
  me my of on or our so some something that the their them then these they this to up us use used using want
  was we when where which who will with without would you your records gets gives
  el la los las un una de del en y o para por con que mi mis al se quiero necesito
  te tu tus su sus si ya no lo le les es son hay como cuando donde entre sobre desde hasta mas muy esto eso esta este
  dice decir hacer haga llevar tener tengo tiene existe ayuda ayude sirve permite pueda puedo cada todo todos algo alguien
  hola favor hazme haz hazlo busco buscando montar encontrar gente haciendo creame quisiera gustaria podria ayudame
  acordarme avisarme idea alguna alguno tipo estilo clon sencilla sencillo antes despues
  let know like want looking people someone doing before after similar clone simple`.split(/\s+/),
);

/** Words that say what shape a thing has, not what it is about. They count, but much less. */
const GENERIC = new Set(
  `mcp server cli tool app application api agent ai skill library package search build create make install find index
  open source platform program manage organize arrange control monitor take keep free autoalojado autoalojada
  code project github python typescript javascript node npm web online assistant query read data
  buscar crear aplicacion herramienta pagina sitio ia proyecto plataforma programa libreria paquete gestionar controlar
  organizar javascript typescript`.split(/\s+/),
);

/** Light stemming: enough to match "tickets" with "ticket" and "estimating" with "estimate". */
export function stem(word: string): string {
  if (word.length > 5 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 6 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 4 && /(ches|shes|sses|xes)$/.test(word)) return word.slice(0, -2);
  const one = word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
  // "Facturae" is a format, not an invoice, so an e after a vowel stays.
  return one.length > 5 && /[^aeiou]e$/.test(one) ? one.slice(0, -1) : one;
}

/** What somebody typed, without the markup that came along when pasting. */
export const plainText = (s: string) =>
  s.replace(/<(script|style)\b[\s\S]*?(<\/\1\s*>|$)/gi, ' ').replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/\s+/g, ' ').trim();

/** ALL IN CAPITALS: the letters say nothing about names. */
export const isShouted = (s: string) => /\p{L}/u.test(s) && !/\p{Ll}/u.test(s);

const splitWords = (s: string) => s.match(/[\p{L}\p{N}]+/gu) ?? [];

/** Stemmed words of any text. camelCase is split too, so "RenfeCli" matches "renfe". */
export function tokens(s: string): string[] {
  return splitWords(s.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')).map((w) => stem(fold(w)));
}

/** "un tren a Barcelona", "a train to Paris": what follows is a destination, not a brand. */
const GOING = /\b(?:tren|vuelo|viaje|viajar|ir|autobús|billetes?|train|flight|trip|bus|tickets?|travel|go)\s+(?:a|to)\s+$/i;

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
    // One capital and then small letters: "PDF" is an acronym, and TEXT IN CAPITALS says nothing.
    const capital = !sentenceStart && /^\p{Lu}.*\p{Ll}/u.test(raw);
    const where = isPlace(word) || (capital && GOING.test(brief.slice(0, m.index)));
    out.push({ word, stem: st, generic: generic || where, proper: capital && !generic && !where });
  }
  return out;
}

/** Third-party text goes to an agent, so strip control characters and cap the length. */
export function clean(s: unknown, max = 280): string {
  if (typeof s !== 'string') return '';
  const t = s.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}
