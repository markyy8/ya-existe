import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createFetcher, type FetchJson } from '../src/core/http.ts';
import { localEmbedder } from '../src/library/embed.ts';
import { type IdeaResult, lookUp, type Models, type Question, questionKey, readQuestion } from './idea.ts';
import { localTranslator } from './translate.ts';

const PUBLIC = new URL('./public/', import.meta.url);
const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  ico: 'image/x-icon',
  woff2: 'font/woff2',
  mp4: 'video/mp4',
};
/** Only what is in the folder when the server starts, by exact path. */
const FILES = new Map(
  readdirSync(PUBLIC, { recursive: true, encoding: 'utf8' })
    .map((f) => f.replaceAll('\\', '/'))
    .flatMap((f): [string, [file: string, type: string]][] => {
      const type = TYPES[f.split('.').at(-1)!];
      return type ? [[f === 'index.html' ? '/' : `/${f}`, [f, type]]] : [];
    }),
);
const HEADERS = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};
/** Anyone may call the search from their own page. It holds no account and no cookies. */
const OPEN = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS' };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export type SiteOptions = {
  fetchJson: FetchJson;
  models: Models;
  /** Searches per visitor and minute. */
  perMinute?: number;
  /** Searches running at once, for all visitors. */
  atOnce?: number;
  /** Set only behind a proxy that writes x-forwarded-for itself. */
  trustProxy?: boolean;
};

/** Public site: one page and one endpoint. It never touches the personal block library. */
export function createSite({ fetchJson, models, perMinute = 10, atOnce = 6, trustProxy = false }: SiteOptions): Server {
  const visits = new Map<string, { count: number; until: number }>();
  const answers = new Map<string, { result: IdeaResult; until: number }>();
  const meaning = async () => ({ embed: await models.embed(), model: 'local' as const });
  let running = 0;

  const allowed = (visitor: string) => {
    const now = Date.now();
    if (visits.size > 5000) for (const [k, v] of visits) if (v.until < now) visits.delete(k);
    const seen = visits.get(visitor);
    if (!seen || seen.until < now) {
      visits.set(visitor, { count: 1, until: now + MINUTE });
      return true;
    }
    return ++seen.count <= perMinute;
  };

  async function answer(question: Question): Promise<IdeaResult> {
    const result = await lookUp(question, { fetchJson, meaning }, models);
    // A partial answer is worth showing once, not remembering.
    if (!result.incomplete.length) {
      if (answers.size >= 500) answers.delete(answers.keys().next().value!);
      answers.set(questionKey(question), { result, until: Date.now() + HOUR });
    }
    return result;
  }

  return createServer(async (req, res) => {
    const json = (status: number, body: unknown) =>
      void res
        .writeHead(status, { ...HEADERS, ...OPEN, 'content-type': TYPES.json, 'cache-control': 'no-store' })
        .end(JSON.stringify(body));
    if (req.method === 'OPTIONS') return void res.writeHead(204, OPEN).end();
    if (req.method !== 'GET') return json(405, { error: 'method' });
    let url: URL;
    try {
      url = new URL(req.url ?? '/', 'http://site');
    } catch {
      return json(400, { error: 'url' });
    }
    const file = FILES.get(url.pathname);
    if (file) {
      const body = readFileSync(new URL(file[0], PUBLIC));
      return void res.writeHead(200, { ...HEADERS, 'content-type': file[1], 'cache-control': 'no-cache' }).end(body);
    }
    if (url.pathname !== '/api/idea') return json(404, { error: 'not-found' });

    const question = readQuestion(url);
    if (!question) return json(400, { error: 'length' });
    const known = answers.get(questionKey(question));
    if (known && known.until > Date.now()) return json(200, known.result);

    const forwarded = trustProxy ? String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)?.trim() : '';
    if (!allowed(forwarded || req.socket.remoteAddress || '')) return json(429, { error: 'too-many' });
    if (running >= atOnce) return json(503, { error: 'busy' });
    running++;
    try {
      json(200, await answer(question));
    } catch (e) {
      console.error(e);
      json(500, { error: 'failed' });
    } finally {
      running--;
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const models: Models = { translate: localTranslator, embed: localEmbedder };
  // Load both models now, so the first visitor does not wait for them.
  Promise.all([models.translate(), models.embed()]).then(
    () => console.log('Modelos cargados'),
    (e: Error) => console.warn(`Sin modelos locales, la busqueda sera peor: ${e.message}`),
  );
  const port = Number(process.env.PORT ?? 4178);
  const host = process.env.HOST ?? '127.0.0.1';
  createSite({ fetchJson: createFetcher(), models, trustProxy: process.env.TRUST_PROXY === '1' })
    .listen(port, host, () => console.log(`http://${host}:${port}`));
  if (!process.env.GITHUB_TOKEN) console.log('Sin GITHUB_TOKEN: GitHub permite unas 3 busquedas por minuto');
}
