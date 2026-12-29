export const MARKER = '<!-- ya-existe-comment -->';

const MAX_IDEA_LENGTH = 200;
const MIN_IDEA_LENGTH = 3;
const COMPACT = new Intl.NumberFormat('es', { notation: 'compact', maximumFractionDigits: 1 });
const MONTH = new Intl.DateTimeFormat('es', { month: 'short', year: 'numeric', timeZone: 'UTC' });

const normalizeLabel = (value) => String(value ?? '').trim().toLowerCase();

/** Decide whether this issue event should trigger a lookup for targetLabel. */
export function shouldProcessEvent(event, targetLabel = 'idea') {
  const wanted = normalizeLabel(targetLabel);
  if (!wanted || !event?.issue || event.issue.pull_request) return false;

  // On `labeled`, react only when the newly added label is the configured one.
  if (event.action === 'labeled') {
    return normalizeLabel(event.label?.name) === wanted;
  }
  if (event.action === 'opened') {
    const labels = Array.isArray(event.issue.labels) ? event.issue.labels : [];
    return labels.some((l) => normalizeLabel(typeof l === 'string' ? l : l?.name) === wanted);
  }
  return false;
}

/** Extract a clean 3..200 character query from the issue title (matching web/worker.ts). */
export function extractIdea(issue) {
  const raw = String(issue?.title ?? '')
    .replace(/^\s*(?:\[idea\]|idea\s*:)\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (raw.length < MIN_IDEA_LENGTH) return null;
  if (raw.length <= MAX_IDEA_LENGTH) return raw;
  const cut = raw.slice(0, MAX_IDEA_LENGTH);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim();
}

const KIND_LABEL = { mcp: 'MCP', cli: 'CLI', skill: 'Skill', library: 'Librería', repo: 'Repo', app: 'App', api: 'API' };

/** Escape untrusted third-party text so it cannot break Markdown or trigger @mentions. */
export function escapeMarkdown(text) {
  return String(text ?? '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/([\\`*_{}[\]()#+\-.!<>|])/g, '\\$1')
    .replace(/(^|[^\w@])@([a-zA-Z0-9](?:[a-zA-Z0-9]|\\[-_]|\/)*)/g, (_, sp, handle) => `${sp}\`@${handle.replace(/\\([-_])/g, '$1')}\``);
}

/** Allow only http(s) URLs and encode parentheses so Markdown links stay intact. */
export function safeUrl(raw) {
  try {
    const parsed = new URL(String(raw ?? ''));
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.href.replace(/\(/g, '%28').replace(/\)/g, '%29');
  } catch {
    return null;
  }
}

function formatFacts(match) {
  const facts = [];
  if (match.kind && KIND_LABEL[match.kind]) facts.push(KIND_LABEL[match.kind]);
  if (typeof match.stars === 'number' && match.stars > 0) {
    facts.push(`${COMPACT.format(match.stars)} ${match.stars === 1 ? 'estrella' : 'estrellas'}`);
  }
  if (typeof match.weeklyDownloads === 'number' && match.weeklyDownloads > 0) {
    facts.push(`${COMPACT.format(match.weeklyDownloads)} descargas/semana`);
  }
  if (match.lastActivity) {
    const date = new Date(match.lastActivity);
    if (!Number.isNaN(date.getTime())) facts.push(`activo en ${MONTH.format(date)}`);
  }
  if (match.license) {
    facts.push(match.license.startsWith('custom') ? 'licencia propia' : `licencia ${escapeMarkdown(match.license)}`);
  } else {
    facts.push('sin licencia indicada');
  }
  return facts.join(' · ');
}

function formatMatch(match) {
  const name = escapeMarkdown(match.name || 'Proyecto');
  const url = safeUrl(match.url);
  const title = url ? `[**${name}**](${url})` : `**${name}**`;
  const tag = match.close ? ' *(muy parecido)*' : '';
  const desc = match.description ? ` — ${escapeMarkdown(String(match.description).slice(0, 160))}` : '';
  const facts = formatFacts(match);
  return `- ${title}${tag}${desc}\n  <sub>${facts}</sub>`;
}

export function formatComment(result, siteUrl = 'https://yaexiste.markyy.dev', maxResults = 5) {
  const base = siteUrl.replace(/\/+$/, '');
  const idea = String(result?.idea ?? '').trim();
  const searchLink = safeUrl(`${base}/?idea=${encodeURIComponent(idea)}`) ?? base;
  const matches = Array.isArray(result?.matches) ? result.matches : [];
  const limit = Math.min(15, Math.max(1, Number(maxResults) || 5));
  const shown = matches.slice(0, limit);
  const closeCount = matches.filter((m) => m.close).length;

  const lines = [MARKER, '### ¿Ya existe? — Resultados previos', ''];

  if (shown.length === 0) {
    lines.push('No hemos encontrado nada muy parecido en los catálogos consultados.');
    lines.push('Puede que sea una idea nueva, o que aparezca con otras palabras.');
  } else {
    const intro = closeCount > 0
      ? `Hay **${closeCount === 1 ? '1 proyecto muy parecido' : `${closeCount} proyectos muy parecidos`}** antes de empezar de cero:`
      : 'No hay nada idéntico, pero estas piezas pueden servirte de base:';
    lines.push(intro, '');
    for (const m of shown) lines.push(formatMatch(m));
    if (matches.length > shown.length) {
      lines.push('', `Y ${matches.length - shown.length} resultados más en [yaexiste.markyy.dev](${searchLink}).`);
    }
  }

  const incomplete = Array.isArray(result?.incomplete) ? result.incomplete.filter(Boolean) : [];
  if (incomplete.length > 0) {
    lines.push('', `> Algunas fuentes no respondieron a tiempo (${incomplete.map(escapeMarkdown).join(', ')}).`);
  }

  lines.push(
    '',
    `[Ver búsqueda completa](${searchLink}) · Los resultados son orientativos y no están auditados; revisa cada enlace antes de usar o instalar nada.`,
  );
  return lines.join('\n');
}
