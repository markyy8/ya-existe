import { type Term, terms, tokens } from './text.ts';

/** Same word in another form: "estudiar" and "estudio", but not "compra" and "comprueba", nor "plan" and "planta". */
function akin(a: string, b: string): boolean {
  let same = 0;
  while (same < a.length && a[same] === b[same]) same++;
  const longer = Math.max(a.length, b.length);
  const shorter = Math.min(a.length, b.length);
  if (same === shorter && longer === shorter) return true;
  if (same === shorter && shorter >= 4 && longer - shorter <= (shorter > 4 ? 2 : 1)) return true;
  return same >= 5 && same / longer >= 0.72;
}

const ACTION = /..(ar|er|ir|dora?|cion)$/;

/** What a thing is about says more than what it does: "diseñar tatuajes" is about tattoos. */
function weigh(phrasing: string): { term: Term; weight: number }[] {
  const wanted = terms(phrasing).filter((t) => !t.generic);
  // In "noticias diarias" or "riego automático", the first noun carries the subject.
  const subject = wanted.find((t) => !ACTION.test(t.word));
  return wanted.map((term) => ({ term, weight: ACTION.test(term.word) ? 0.5 : term === subject ? 1.5 : 1 }));
}

/** For each text, the share of the best phrasing's words that it contains, from 0 to 1. */
export function sharedWords(phrasings: string[], texts: string[]): number[] {
  const words = texts.map((t) => [...new Set(tokens(t))]);
  const has = (text: string[], term: Term) => text.some((w) => akin(term.stem, w));

  const asked = phrasings.map((phrasing) =>
    weigh(phrasing).map(({ term, weight }) => {
      // A word few texts use, such as "pádel", says more than one many share, such as "amigos".
      const uses = words.filter((text) => has(text, term)).length;
      return { term, weight: weight * Math.log((texts.length + 1) / (uses + 1)) };
    }),
  );
  const share = (text: string[], phrasing: (typeof asked)[number]) => {
    const total = phrasing.reduce((sum, x) => sum + x.weight, 0);
    const found = phrasing.reduce((sum, x) => sum + (has(text, x.term) ? x.weight : 0), 0);
    return total ? found / total : 0;
  };
  return words.map((text) => Math.max(0, ...asked.map((phrasing) => share(text, phrasing))));
}
