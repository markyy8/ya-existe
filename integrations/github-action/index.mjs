import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { extractIdea, formatComment, MARKER, shouldProcessEvent } from './format.mjs';

const USER_AGENT = 'ya-existe-github-action/0.1 (+https://github.com/markyy8/ya-existe)';
const DEFAULT_API_URL = 'https://yaexiste.markyy.dev';
const DEFAULT_GH_API = 'https://api.github.com';
const REQUEST_TIMEOUT_MS = 25_000;

function parseBaseUrl(raw) {
  const url = new URL(raw || DEFAULT_API_URL);
  const isLocal = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal)) {
    throw new Error(`Unsupported api-url protocol: ${url.protocol}`);
  }
  return url.origin + url.pathname.replace(/\/+$/, '');
}

async function hasExistingComment(ghApi, repo, issueNumber, token, fetchImpl) {
  const url = `${ghApi}/repos/${repo}/issues/${issueNumber}/comments?per_page=100`;
  const res = await fetchImpl(url, {
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'user-agent': USER_AGENT,
      'x-github-api-version': '2022-11-28',
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`GitHub comments lookup failed (${res.status})`);
  const comments = await res.json();
  return Array.isArray(comments) && comments.some((c) => typeof c?.body === 'string' && c.body.includes(MARKER));
}

async function postComment(ghApi, repo, issueNumber, token, body, fetchImpl) {
  const url = `${ghApi}/repos/${repo}/issues/${issueNumber}/comments`;
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'content-type': 'application/json; charset=utf-8',
      'user-agent': USER_AGENT,
      'x-github-api-version': '2022-11-28',
    },
    body: JSON.stringify({ body }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`GitHub comment post failed (${res.status})`);
  return res.json();
}

export async function run(env = process.env, fetchImpl = fetch) {
  const eventPath = env.GITHUB_EVENT_PATH;
  const repo = env.GITHUB_REPOSITORY;
  const token = env['INPUT_GITHUB-TOKEN'] || env.GITHUB_TOKEN;
  const label = env.INPUT_LABEL || 'idea';
  const apiUrl = parseBaseUrl(env['INPUT_API-URL'] || DEFAULT_API_URL);
  const maxResults = Number(env['INPUT_MAX-RESULTS']) || 5;
  const ghApi = (env.GITHUB_API_URL || DEFAULT_GH_API).replace(/\/+$/, '');

  if (!eventPath || !repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    console.log('Sin contexto de evento de GitHub; nada que hacer.');
    return { status: 'skipped', reason: 'no-event' };
  }

  const event = JSON.parse(readFileSync(eventPath, 'utf8'));
  if (!shouldProcessEvent(event, label)) {
    console.log(`La incidencia no coincide con la etiqueta "${label}"; omitida.`);
    return { status: 'skipped', reason: 'label-mismatch' };
  }

  const issueNumber = event.issue.number;
  if (!Number.isInteger(issueNumber) || issueNumber < 1) {
    throw new Error('Número de incidencia inválido en el evento.');
  }

  const idea = extractIdea(event.issue);
  if (!idea) {
    console.log('El título de la incidencia es demasiado corto para buscar (mínimo 3 caracteres).');
    return { status: 'skipped', reason: 'short-idea' };
  }

  if (!token) throw new Error('Falta github-token para publicar el comentario.');

  if (await hasExistingComment(ghApi, repo, issueNumber, token, fetchImpl)) {
    console.log(`La incidencia #${issueNumber} ya tiene un comentario de ¿Ya existe?; omitida.`);
    return { status: 'skipped', reason: 'already-commented' };
  }

  const lookupUrl = `${apiUrl}/api/idea?q=${encodeURIComponent(idea)}`;
  const res = await fetchImpl(lookupUrl, {
    headers: { accept: 'application/json', 'user-agent': USER_AGENT },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  // Back off gracefully on rate limits instead of failing the repository's workflow.
  if (res.status === 429) {
    console.log('Límite temporal de la API pública alcanzado (429); se omite sin fallar.');
    return { status: 'skipped', reason: 'rate-limited' };
  }
  if (!res.ok) {
    console.log(`La API devolvió ${res.status}; se omite sin comentar.`);
    return { status: 'skipped', reason: `api-${res.status}` };
  }

  const data = await res.json();
  const body = formatComment(data, apiUrl, maxResults);
  await postComment(ghApi, repo, issueNumber, token, body, fetchImpl);
  console.log(`Comentario publicado en ${repo}#${issueNumber}.`);
  return { status: 'commented', issueNumber, matches: data.matches?.length ?? 0 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exitCode = 1;
  });
}
