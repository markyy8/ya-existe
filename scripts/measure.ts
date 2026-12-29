/**
 * How good are the results for Spanish ideas?
 * `npm run measure`, or `npm run measure -- https://…` for a running site.
 * The site and GitHub limit requests, so expect several minutes.
 * For each idea in fixtures/ideas.json it counts how many of the first five results are about the right thing.
 */
import { readFileSync } from 'node:fs';
import { createFetcher } from '../src/core/http.ts';
import { fold } from '../src/core/fold.ts';
import { localEmbedder } from '../src/library/embed.ts';
import { type IdeaResult, lookUp } from '../web/idea.ts';
import { localTranslator } from '../web/translate.ts';

type Case = {
  idea: string;
  /** A good result mentions one of these. */
  about: string[];
  /** Projects that should appear. An empty list means none should. */
  retoX?: string[];
};
const cases: Case[] = JSON.parse(readFileSync(new URL('../fixtures/ideas.json', import.meta.url), 'utf8'));
const site = process.argv[2];
const fetchJson = createFetcher();
const meaning = async () => ({ embed: await localEmbedder(), model: 'local' as const });

const ask = async (idea: string): Promise<IdeaResult | undefined> => {
  if (!site) return lookUp({ idea }, { fetchJson, meaning }, { translate: localTranslator, embed: localEmbedder });
  const res = await fetch(new URL(`/api/idea?q=${encodeURIComponent(idea)}`, site));
  return res.ok ? ((await res.json()) as IdeaResult) : undefined;
};

let good = 0;
let shown = 0;
let empty = 0;
let retoXOk = 0;
for (const { idea, about, retoX } of cases) {
  let r = await ask(idea);
  // GitHub allows ten searches a minute without a token, and the site ten ideas.
  for (let i = 0; i < 3 && (!r || r.incomplete.includes('github')); i++) {
    await new Promise((done) => setTimeout(done, 61_000));
    r = await ask(idea);
  }
  if (!r) throw new Error(`${site} does not answer`);
  const top = r.matches.slice(0, 5);
  const right = (m: IdeaResult['matches'][number]) => {
    const text = fold(`${m.name} ${m.description}`);
    return about.some((w) => text.includes(fold(w)));
  };
  const hits = top.filter(right).length;
  good += hits;
  shown += top.length;
  if (!hits) empty++;
  const names = (r.retoX ?? []).map((p) => p.name);
  const ok = !retoX || (retoX.length ? retoX.every((n) => names.includes(n)) : !names.length);
  if (ok) retoXOk++;
  console.log(`${hits}/${top.length}  ${idea}  (${r.english})`);
  console.log(`      ${top.map((m) => (right(m) ? '' : '✗ ') + m.name).join(', ') || 'nothing'}`);
  console.log(`      Reto X${ok ? '' : ' ✗'}: ${names.join(', ') || 'nobody'}`);
  if (r.incomplete.length) console.log(`      no answer: ${r.incomplete.join(', ')}`);
}
console.log(`\n${good} of the ${shown} results shown are on topic; ${empty} of ${cases.length} ideas got none.`);
console.log(`Reto X right for ${retoXOk} of ${cases.length}.`);
