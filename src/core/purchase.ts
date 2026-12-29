/** Looking something up and paying for it are different jobs, and most tools only do the first. */
const PAYING =
  /\b(compr(?:ar|a|e)|reserv(?:ar|a|e|as)|pagar?|pedir|buy(?:s|ing)?|purchas(?:e|es|ing)|book(?:s|ing)?|reserv(?:e|es|ing)|order(?:s|ing)?|checkout|pay(?:s|ing)?)\b/gi;
/** What somebody says when they want to pay or book. "La compra" alone is a shopping list. */
const WANTED = /\b(comprar|reservar|pagar|pedir|buy|purchase|book|reserve|order)\b/i;
/** "No compra billetes", "never checks out", "does not buy". */
const DENIED = /\b(no|ni|sin|nunca|not|nor|never|without|cannot|can't|doesn't)\s+(?:\p{L}+\s+)?$/iu;

const pays = (text: string) =>
  [...text.matchAll(PAYING)].some((m) => !DENIED.test(text.slice(Math.max(0, m.index - 30), m.index)));

export const wantsToPay = (idea: string) => WANTED.test(idea);

const BONUS = 0.15;

/** Extra score for a tool that says it buys or books, when that is what was asked. */
export function purchaseBonus(ideas: string[], tool: { description: string; keywords?: string[] }): number {
  if (!ideas.some(wantsToPay)) return 0;
  // Each text alone, or a tag before "No compra" would hide the denial.
  const texts = [tool.description, ...(tool.keywords ?? [])];
  const denies = texts.some((t) => [...t.matchAll(PAYING)].length > 0 && !pays(t));
  return !denies && texts.some(pays) ? BONUS : 0;
}
