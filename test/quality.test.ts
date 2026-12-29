import { expect, test } from 'vitest';
import { check } from '../src/core/check.ts';
import { ecosystemOf } from '../src/core/ecosystem.ts';
import { planQueries } from '../src/core/plan.ts';
import { rivalOf } from '../src/core/rival.ts';
import { dedupe } from '../src/core/score.ts';
import { sharedWords } from '../src/core/sharedWords.ts';
import { plainText, terms } from '../src/core/text.ts';
import type { Candidate, Evidence } from '../src/core/types.ts';
import { readQuestion } from '../web/idea.ts';
import { LOCAL, order } from '../web/order.ts';
import { translateIdea } from '../web/translate.ts';

const names = (idea: string) => terms(idea).filter((t) => t.proper).map((t) => t.word);
const candidate = (name: string, evidence: Evidence, over: Partial<Candidate> = {}): Candidate => ({
  name, url: `https://github.com/${name}`, source: 'github', description: 'Shared expenses', kind: 'repo', kinds: ['repo'],
  ways: [], alsoAt: [], relevance: 0.8, quality: 0.5, freshness: 1, score: 0.8, evidence, ...over,
});
const wanted = { idea: 'dividir gastos', rival: false, kinds: [] };

test('countries, languages, acronyms, capitals and destinations are not brands', () => {
  expect(names('comprar un billete de Renfe')).toEqual(['renfe']);
  expect(names('rutas de senderismo en España')).toEqual([]);
  expect(names('leer un PDF en Python')).toEqual([]);
  expect(names('QUIERO DIVIDIR GASTOS')).toEqual([]);
  expect(names('reservar un tren a Barcelona')).toEqual([]);
});

test('naming a language leaves out the catalogues that cannot have it', () => {
  const plan = planQueries('paquete de Python para leer facturas');
  expect(plan.npm).toEqual([]);
  expect(plan.github.every((q) => q.endsWith('language:python'))).toBe(true);
  expect(planQueries('librería de TypeScript para validar un NIF').pypi).toEqual([]);
  expect(ecosystemOf('dividir gastos')).toBeUndefined();
});

test('GitHub is asked for known projects too, and for alternatives when somebody wants a clone', () => {
  expect(planQueries('split expenses between friends', [], [], 3).github).toContain('split expenses stars:>10');
  expect(planQueries('clon de notion para mi equipo', [], [], 3).github).toContain('notion alternative stars:>10');
  expect(rivalOf(['encuestas tipo Typeform'])).toBe('typeform');
  expect(rivalOf(['preguntas tipo test'])).toBeUndefined();
});

test('"plan" is not a "planta"', () => {
  expect(sharedWords(['regar las plantas'], ['Tu plan de estudio', 'Cuida cada planta'])).toEqual([0, expect.any(Number)]);
  expect(sharedWords(['regar las plantas'], ['Cuida cada planta', 'Otra cosa'])[0]).toBeGreaterThan(0);
});

test('pasted markup is taken off', () => {
  expect(plainText('<b>dividir</b> gastos <script>alert(1)</script>')).toBe('dividir gastos');
  expect(plainText('si a < b y c > d')).toBe('si a < b y c > d');
});

test('the same skill under several owners is one result, the most installed', () => {
  const skill = (owner: string, installs: number) =>
    candidate('pdf', { installs }, { source: 'skills', url: `https://skills.sh/${owner}/x/pdf` });
  const [only, ...rest] = dedupe([skill('copy', 5), skill('author', 900)]);
  expect(rest).toEqual([]);
  expect(only!.url).toContain('author');
});

test('one order: close ones first, never archived or abandoned, and fame does not make up for fit', () => {
  const good = candidate('a/good', { stars: 40 });
  const archived = candidate('a/old', { stars: 9000, archived: true }, { quality: 0.3 });
  const famous = candidate('a/famous', { stars: 90_000 }, { quality: 1, relevance: 0.4 });
  const found = order([famous, archived, good], [LOCAL.related, 0.9, 0.7], LOCAL, wanted);
  expect(found[0]).toMatchObject({ candidate: { name: 'a/good' }, close: true });
  expect(found.slice(1).some((x) => x.close)).toBe(false);
  expect(found.at(-1)!.candidate.name).toBe('a/famous');
});

test('?en= has the same limits as ?q=', () => {
  const read = (query: string) => readQuestion(new URL(`https://x.example/api/idea?${query}`));
  expect(read('q=dividir+gastos&en=split+bills')).toEqual({ idea: 'dividir gastos', english: 'split bills' });
  expect(read('q=dividir+gastos')).toEqual({ idea: 'dividir gastos' });
  expect(read('q=dividir+gastos&en=a')).toBeUndefined();
  expect(read(`q=dividir+gastos&en=${'a'.repeat(201)}`)).toBeUndefined();
});

test('the translation keeps names that the model drops', async () => {
  const english = await translateIdea('leer facturas Facturae', async () => 'I want an app to read invoices.');
  expect(english).toBe('read invoices facturae');
});

test('a tool the community vouches for is close with less similarity, unless it does not book what was asked', () => {
  const checked = { checked: '2026-12-29' };
  const books = candidate('a/books', checked, { description: 'Reserva y paga billetes de Renfe' });
  const looks = candidate('a/looks', checked, { description: 'Horarios de Renfe. No compra billetes' });
  const stranger = candidate('a/stranger', {}, { description: 'Reserva billetes de Renfe' });
  const near = LOCAL.close - 0.1;
  const close = (idea: string) =>
    order([books, looks, stranger], [near, near, near], LOCAL, { ...wanted, idea }).filter((x) => x.close).map((x) => x.candidate.name);
  expect(close('reservar un billete de Renfe')).toEqual(['a/books']);
  expect(close('horarios de Renfe').sort()).toEqual(['a/books', 'a/looks']);
});

test('an idea with nothing to search is an empty answer, not an error', async () => {
  const deps = { fetchJson: async () => undefined };
  for (const idea of ['!!!', 'de la el', '😀😀😀']) {
    expect(planQueries(idea).github).toEqual([]);
    expect((await check(idea, { retoX: false }, deps)).candidates).toEqual([]);
  }
});
