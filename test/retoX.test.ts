import { DatabaseSync } from 'node:sqlite';
import { expect, test } from 'vitest';
import { checkText } from '../src/cli/text.ts';
import { HttpCache } from '../src/core/cache.ts';
import { check } from '../src/core/check.ts';
import { createFetcher, type FetchJson } from '../src/core/http.ts';
import { similarProjects } from '../src/core/similarProjects.ts';
import { ownUrl } from '../src/sources/ownFile.ts';
import { NOTES_FILE, readNotes, readPage, RETO_X, retoXEntries } from '../src/sources/retoX.ts';

const project = (slug: string, name: string, summary: string, over = {}) => ({
  slug, name, summary, user: 'ana', id: '123', url: `https://${slug}.example`, vistas: 9, cara: 'https://x/y.jpg', ...over,
});
const pageWith = (projects: unknown) =>
  `<html><script id="data" type="application/json">${JSON.stringify({ projects })}</script></html>`;
const html = pageWith([
  project('repaso', 'Repaso', 'Sube tus apuntes y estudia con preguntas.'),
  project('gastos', 'Cuentas', 'Apunta cada gasto con una frase.'),
  project('tren', 'Tren', 'Mira los retrasos de tu tren.', { url: 'javascript:alert(1)' }),
  project('mimo', 'Mimo', 'Encuentra animales en adopción.'),
  project('x-99', 'Cita de @ana', 'Consulta la publicación de @ana.'),
]);

const post = 'https://x.com/ana/status/123';
const notes = [
  {
    slug: 'repaso', name: 'Repaso', user: '@ana', url: 'https://repaso.example', post,
    summary: 'Sube tus apuntes y estudia con preguntas.', summaryEn: 'Turn your notes into flashcards.',
    kind: 'app', repo: 'https://github.com/ana/repaso', license: 'MIT', install: 'npx -y repaso', agent: true,
    status: 'disponible', tags: ['oposiciones'], checked: '2026-12-29',
  },
  {
    slug: 'vuelos', name: 'Vuelos', user: 'eva', url: post, post, summary: 'Avisa cuando baja un billete de avión.',
    summaryEn: 'Flight price alerts.', kind: 'app', repo: null, license: null, install: null, agent: false,
    status: 'en desarrollo', tags: [], checked: '2026-12-29',
  },
  { slug: 'roto', name: 'Sin resumen', user: 'eva' },
];

/** Reto X as it would answer: `page` and `file` are what each address returns. */
const site = (page: string, file?: unknown): FetchJson => async (url, _headers, read) => {
  if (url === RETO_X) return read!(page);
  return url === ownUrl(NOTES_FILE) ? file : undefined;
};

test('the page: only public fields, no quotes, no unsafe links', () => {
  const found = readPage(html);
  expect(found.map((p) => p.name)).toEqual(['Repaso', 'Cuentas', 'Tren', 'Mimo']);
  expect(found[0]).toEqual({
    slug: 'repaso', name: 'Repaso', user: 'ana', url: 'https://repaso.example', post,
    summary: 'Sube tus apuntes y estudia con preguntas.',
  });
  expect(found[2]!.url).toBe(post);
});

test('the cache stores the trimmed list, not the page', async () => {
  const cache = new HttpCache(new DatabaseSync(':memory:'));
  await createFetcher(cache, (async () => new Response(html)) as unknown as typeof fetch)(RETO_X, {}, readPage);
  expect(cache.get(RETO_X)!.body).not.toMatch(/vistas|script/);
});

test('the notes say what can be used or reused', () => {
  const [repaso, vuelos, ...rest] = readNotes(notes);
  expect(rest).toEqual([]);
  expect(repaso).toMatchObject({
    user: 'ana', repo: 'https://github.com/ana/repaso', install: 'npx -y repaso', agent: true, ways: ['use', 'part', 'fork'],
  });
  expect(vuelos).toMatchObject({ agent: false, ways: [] });
  expect(vuelos).not.toHaveProperty('repo');
  expect(readNotes([{ ...notes[0], install: 'npx x; rm -rf ~' }])[0]).not.toHaveProperty('install');
});

test('what is not ready yet is shown as such and not offered for use', async () => {
  const early = (status: string) => readNotes([{ ...notes[0], status }])[0]!;
  expect(early('disponible').ways).toContain('use');
  for (const status of ['en desarrollo', 'lista de espera', 'no responde']) {
    expect(early(status)).toMatchObject({ status, ways: ['part', 'fork'] });
    expect(early(status)).not.toHaveProperty('install');
  }
  expect(early('otra cosa')).not.toHaveProperty('status');
  const waiting = [{ ...notes[0], status: 'lista de espera' }];
  const r = await check('estudiar con mis apuntes', {}, { fetchJson: site(html, waiting) });
  expect(r.retoX![0]!.status).toBe('lista de espera');
  expect(checkText(r, { lang: 'es', rephrased: false })).toContain('@ana (Lista de espera)');
  expect(checkText(r, { lang: 'en', rephrased: false })).toContain('@ana (Waiting list)');
});

test('notes come first and the page adds the projects they lack', async () => {
  const names = async (fetchJson: FetchJson) => (await retoXEntries(fetchJson)).map((p) => p.name);
  expect(await names(site(html, notes))).toEqual(['Repaso', 'Vuelos', 'Cuentas', 'Tren', 'Mimo']);
  expect(await names(site('<html>new design</html>', notes))).toEqual(['Repaso', 'Vuelos']);
});

test('finds people on the same thing, and nobody for an unrelated idea', async () => {
  const names = async (idea: string) => (await similarProjects([idea], readPage(html))).map((p) => p.name);
  expect(await names('app para estudiar con mis apuntes')).toEqual(['Repaso']);
  expect(await names('gestionar gastos')).toEqual(['Cuentas']);
  expect(await names('afinar una guitarra')).toEqual([]);
  expect(await names('app')).toEqual([]);
});

test('English summaries and tags help to find a project, but are not shown', async () => {
  const entries = await retoXEntries(site(html, notes));
  for (const idea of ['flashcards from notes', 'oposiciones']) {
    const [found] = await similarProjects([idea], entries);
    expect(found!.name).toBe('Repaso');
    expect(Object.keys(found!)).not.toEqual(expect.arrayContaining(['tags']));
  }
});

test('a sentence model that fails leaves the match to words', async () => {
  const embed = () => Promise.reject(new Error('no model'));
  const found = await similarProjects(['gestionar gastos'], readPage(html), { embed, model: 'local' });
  expect(found.map((p) => p.name)).toEqual(['Cuentas']);
});

test('they come apart from the things to install, in the terminal too', async () => {
  const r = await check('estudiar con mis apuntes', {}, { fetchJson: site(html, notes) });
  expect(r.retoX!.map((p) => p.name)).toEqual(['Repaso']);
  expect(r.candidates.map((c) => c.name)).not.toContain('Repaso');
  expect(checkText(r, { lang: 'es', rephrased: false })).toMatch(/Reto X[\s\S]*Repaso, @ana → usarlo[\s\S]*\$ npx -y repaso/);
});

test('if the page fails or changes, the rest still answers and says so', async () => {
  const broken = ['<html>new design</html>', pageWith([]), pageWith('nope'), '<script id="data">{oops</script>'];
  for (const page of broken) {
    // An empty list would send it to the copy in the package.
    const r = await check('estudiar con apuntes', {}, { fetchJson: site(page, [{}]) });
    expect(r.retoX).toBeUndefined();
    expect(r.incomplete).toEqual(['reto-x']);
  }
});
