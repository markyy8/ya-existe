/** One result. Every field but the name may be missing, and the card says only what it knows. */
import { copyButton, el, githubRepo, https, linkOrText, projectLinks } from './elementos.js';
import { licenceText } from './licencia.js';

const SITES = {
  'github.com': 'GitHub',
  'npmjs.com': 'npm',
  'pypi.org': 'PyPI',
  'skills.sh': 'skills.sh',
  'registry.modelcontextprotocol.io': 'Registro de MCP',
};
/** As similar as the close ones, with a reason to think twice. */
const WEAK = { stopped: 'Muy parecido, lleva tiempo parado', 'little-used': 'Muy parecido, aún poco usado' };
const WAYS = { use: 'usarlo', part: 'coger una parte', fork: 'adaptarlo' };

const compact = new Intl.NumberFormat('es', { notation: 'compact', maximumFractionDigits: 1 });
const month = new Intl.DateTimeFormat('es', { month: 'short', year: 'numeric' });
const either = new Intl.ListFormat('es', { type: 'disjunction' });

/** "1 estrella", "3 mil estrellas", or nothing when the number is unknown. Zero is worth telling. */
const count = (n, one, many) => typeof n === 'number' && `${compact.format(n)} ${n === 1 ? one : many}`;
const when = (label, date) => !Number.isNaN(Date.parse(date)) && `${label} ${month.format(new Date(date))}`;

function siteOf(url) {
  const safe = https(url);
  if (!safe) return undefined;
  const host = new URL(safe).hostname.replace(/^www\./, '');
  return SITES[host] ?? host;
}

const tag = (textContent, className = '') => el('span', { className: `tag ${className}`, textContent });

/** Only what somebody from the community tried carries a check date. */
const tagsOf = ({ url, close, weak, checked, archived }) => [
  siteOf(url) && tag(siteOf(url)),
  checked && tag('De la comunidad', 'ours'),
  close && tag('Muy parecido', 'close'),
  weak && tag(WEAK[weak]),
  archived && tag('Archivado', 'old'),
];

const factsOf = (m) => [
  count(m.stars, 'estrella', 'estrellas'),
  count(m.weeklyDownloads, 'descarga/semana', 'descargas/semana'),
  count(m.installs, 'instalación', 'instalaciones'),
  m.language,
  // An archived project may have a recent date and still be over.
  !m.archived && when('Activo en', m.lastActivity),
  when('Revisado en', m.checked),
  licenceText(m.license),
].filter(Boolean);

function waysOf(ways) {
  const known = (ways ?? []).map((way) => WAYS[way]).filter(Boolean);
  return known.length > 0 && el('p', { className: 'ways-out', textContent: `Puedes ${either.format(known)}.` });
}

export function card(match) {
  const { name, url, description, install, homepage, archived, openIssues, ways } = match;
  // A remote MCP server has no command, only an address to paste in the agent.
  const command = install?.replace(/^remote MCP: /, '');
  return el('li', {},
    el('div', { className: 'name' }, el('h3', {}, linkOrText(url, name)), ...tagsOf(match)),
    description && el('p', { textContent: description }),
    el('p', { className: 'facts' }, ...factsOf(match).map((fact) => el('span', { textContent: fact }))),
    waysOf(ways),
    command && el('div', { className: 'install' }, el('code', { textContent: command }), copyButton(command, 'Copiar')),
    projectLinks({ name, homepage, repo: githubRepo(url), canJoin: !archived, openIssues }),
  );
}
