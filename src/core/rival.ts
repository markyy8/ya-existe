import { terms } from './text.ts';

const COPY = 'clon|clone|alternativas?|alternatives?';
const LIKE = 'tipo|estilo|como|like|parecid[oa]s?|similar(?:es)?';
/** "clon de notion": what follows is a product, whatever its capitals. */
const COPY_OF = new RegExp(`\\b(?:${COPY})\\s+(?:de|a|al|of|to|for)\\s+([\\p{L}\\d]+)`, 'iu');
/** "tipo Typeform": only with a capital, because "tipo test" is not a product. */
const LIKE_A = new RegExp(`\\b(?:${LIKE})\\s+(?:(?:a|al|to)\\s+)?([\\p{L}\\d]+)`, 'giu');
const SAYS_SO = new RegExp(`\\b(?:${COPY}|replacement)\\b`, 'i');

/** The product somebody wants another of. Its own clients and plugins are not what they are after. */
export function rivalOf(texts: string[]): string | undefined {
  for (const text of texts) {
    const copied = text.match(COPY_OF)?.[1];
    if (copied) return copied.toLowerCase();
    const proper = new Set(terms(text).filter((t) => t.proper).map((t) => t.word));
    const liked = [...text.matchAll(LIKE_A)].map((m) => m[1]!.toLowerCase()).find((w) => proper.has(w));
    if (liked) return liked;
  }
  return undefined;
}

export const isAlternative = (description: string) => SAYS_SO.test(description);
