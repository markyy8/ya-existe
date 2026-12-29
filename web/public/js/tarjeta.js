/** One result. Every field but the name may be missing, and the card says only what it knows. */
import { copyIcon, el, githubRepo, heard, https, icon, linkOrText, projectLinks } from './elementos.js';
import { licenceText } from './licencia.js';

const SITES = {
  'github.com': 'GitHub',
  'npmjs.com': 'npm',
  'pypi.org': 'PyPI',
  'skills.sh': 'skills.sh',
  'registry.modelcontextprotocol.io': 'Registro de MCP',
};
/** As similar as the close ones, with a reason to think twice. */
const WEAK = { stopped: 'Muy parecido, parado', 'little-used': 'Muy parecido, poco usado' };

const compact = new Intl.NumberFormat('es', { notation: 'compact', maximumFractionDigits: 1 });
const month = new Intl.DateTimeFormat('es', { month: 'short', year: 'numeric' });

const fact = (sign, textContent, ...rest) => el('span', { className: 'fact' }, sign && icon(sign), el('span', { textContent }), ...rest);
/** Nothing when the number is unknown. Zero is worth telling. */
const count = (sign, n, one, many) =>
  typeof n === 'number' && fact(sign, compact.format(n), heard(` ${n === 1 ? one : many}`));
const when = (label, date, sign) =>
  !Number.isNaN(Date.parse(date)) && fact(sign, month.format(new Date(date)), heard(` (${label})`));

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
  count('star', m.stars, 'estrella', 'estrellas'),
  count('down', m.weeklyDownloads, 'descarga por semana', 'descargas por semana'),
  count('down', m.installs, 'instalación', 'instalaciones'),
  m.language && fact(undefined, m.language),
  // An archived project may have a recent date and still be over.
  !m.archived && when('último cambio', m.lastActivity, 'clock'),
  when('revisado', m.checked, 'check'),
  fact(undefined, licenceText(m.license).replace(/^Licencia (?=\S)| indicada$/g, '')),
].filter(Boolean);

export function card(match) {
  const { name, url, description, install, homepage, archived, openIssues } = match;
  // A remote MCP server has no command, only an address to paste in the agent.
  const command = install?.replace(/^remote MCP: /, '');
  return el('li', {},
    el('div', { className: 'name' }, el('h3', {}, linkOrText(url, name)), ...tagsOf(match)),
    description && el('p', { textContent: description }),
    el('p', { className: 'facts' }, ...factsOf(match)),
    command && el('div', { className: 'install' }, el('code', { textContent: command }), copyIcon(command, 'Copiar')),
    // The name already goes to the code.
    projectLinks({ name, homepage, repo: githubRepo(url), showCode: false, canJoin: !archived, openIssues }),
  );
}
