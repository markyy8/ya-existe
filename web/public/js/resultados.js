/** Turns an answer from the API into what is seen under the search box. */
import { copyButton, el, https, link, linkOrText } from './elementos.js';
import { agentText, licenceName } from './para-agente.js';
import { retoBlock } from './reto-x.js';

const USES = [
  ['run', 'Úsalo ya'],
  ['build', 'Constrúyelo encima de esto'],
  ['learn', 'Aprende de cómo lo hicieron'],
];
/** How the API names a source that did not answer. */
const SOURCES = {
  github: 'GitHub',
  npm: 'npm',
  pypi: 'PyPI',
  skills: 'skills.sh',
  'mcp-registry': 'el registro de MCP',
  community: 'la lista de la comunidad',
  'reto-x': 'el Reto X',
};
const SITES = {
  'github.com': 'GitHub',
  'npmjs.com': 'npm',
  'pypi.org': 'PyPI',
  'skills.sh': 'skills.sh',
  'registry.modelcontextprotocol.io': 'Registro de MCP',
};
const number = new Intl.NumberFormat('es', { notation: 'compact', maximumFractionDigits: 1 });
const month = new Intl.DateTimeFormat('es', { month: 'short', year: 'numeric' });

/** The API does not name the source of each result, but its address does. Only community ones carry a check date. */
function sourceOf({ checked, url }) {
  if (checked) return 'Comunidad';
  const safe = https(url);
  if (!safe) return '';
  const site = new URL(safe).hostname.replace(/^www\./, '');
  return SITES[site] ?? site;
}

function factsOf({ stars, weeklyDownloads, lastActivity, license }) {
  return [
    stars && `${number.format(stars)} ${stars === 1 ? 'estrella' : 'estrellas'}`,
    weeklyDownloads && `${number.format(weeklyDownloads)} descargas/semana`,
    lastActivity && `Activo en ${month.format(new Date(lastActivity))}`,
    license ? `Licencia ${licenceName(license)}` : 'Sin licencia indicada',
  ].filter(Boolean);
}

function row(match) {
  const { name, url, description, install } = match;
  const source = sourceOf(match);
  return el('li', {},
    el('div', {},
      el('div', { className: 'name' },
        el('h3', {}, linkOrText(url, name)),
        source && el('span', { className: 'src', textContent: source }),
      ),
      description && el('p', { textContent: description }),
      install && el('div', { className: 'install' }, el('code', { textContent: install }), copyButton(install, 'Copiar')),
    ),
    el('p', { className: 'facts' }, ...factsOf(match).map((fact) => el('span', { textContent: fact }))),
  );
}

/** A long list shows its start and keeps the rest one tap away, so the other groups are not buried. */
function group(title, list) {
  const inSight = list.length > 6 ? 4 : list.length;
  const rest = list.slice(inSight);
  return el('section', { className: 'group' },
    el('h2', { textContent: title }),
    el('ul', {}, ...list.slice(0, inSight).map(row)),
    rest.length && el('details', {},
      el('summary', { textContent: `Ver otros ${rest.length}` }),
      el('ul', {}, ...rest.map(row)),
    ),
  );
}

function groupsOf(matches) {
  const close = matches.filter((m) => m.close);
  const others = matches.filter((m) => !m.close);
  return [
    ['Lo más parecido', close],
    ...USES.map(([use, title]) => [title, others.filter((m) => m.use === use)]),
  ].filter(([, list]) => list.length).map(([title, list]) => group(title, list));
}

/** What the page says about the search as a whole. */
function summary(idea, matches) {
  const close = matches.filter((m) => m.close).length;
  if (close === 1) {
    return {
      verdict: 'Hay un proyecto muy parecido.',
      advice: 'Ya tienes parte del camino hecho. Pruébalo y dedica tu tiempo a lo que le falta.',
      post: `Mi idea: "${idea}". Ya hay un proyecto muy parecido, así que no empiezo de cero.`,
      missing: '¿Falta algo o sobra algo?',
    };
  }
  if (close) {
    return {
      verdict: `Hay ${close} proyectos muy parecidos.`,
      advice: 'Ya tienes parte del camino hecho. Pruébalos y dedica tu tiempo a lo que les falta.',
      post: `Mi idea: "${idea}". Ya hay ${close} proyectos muy parecidos, así que no empiezo de cero.`,
      missing: '¿Falta algo o sobra algo?',
    };
  }
  const post = `He comprobado si mi idea ya existe: "${idea}".`;
  if (matches.length) {
    return {
      verdict: 'Nada igual, pero no empiezas de cero.',
      advice: 'Estos proyectos resuelven una parte o algo cercano.',
      post,
      missing: '¿Sabes de algo que se parezca más?',
    };
  }
  return {
    verdict: 'No hemos encontrado nada parecido.',
    advice: 'Puede que sea nueva. Prueba también a describirla con otras palabras.',
    post,
    missing: '¿Sabes de algo que debería haber salido?',
  };
}

function shareLinks(idea, post) {
  const onX = new URL('https://x.com/intent/post');
  onX.searchParams.set('text', post);
  // Someone running the site on their own computer has no address worth sharing.
  if (https(location.href)) onX.searchParams.set('url', location.href);
  const google = `https://www.google.com/search?q=${encodeURIComponent(idea)}`;
  return el('p', { className: 'share' },
    link(onX.href, 'Compartir en X'),
    copyButton(location.href, 'Copiar enlace'),
    link(google, 'Buscar en Google'),
  );
}

/** The form for a search that fails, with the idea already written. The person reads it and sends it. */
export function reportUrl(idea) {
  const url = new URL('https://github.com/markyy8/ya-existe/issues/new');
  url.search = new URLSearchParams({
    template: 'busqueda-que-falla.yml',
    title: `Búsqueda: ${idea}`,
    idea,
    donde: 'En la web',
  }).toString();
  return url.href;
}

const report = (idea, question) =>
  el('p', { className: 'help' },
    `${question} `,
    link(reportUrl(idea), 'Cuéntanos esta búsqueda'),
    '. Se abre un formulario público de GitHub con tu idea ya escrita, y no se envía hasta que tú quieras.',
  );

export function showResults(place, { idea, matches, incomplete, retoX }) {
  const { verdict, advice, post, missing } = summary(idea, matches);
  const forAgent = matches.length && agentText(idea, matches, location.href);
  const anyClose = matches.some((m) => m.close);
  const [first, ...others] = groupsOf(matches);
  const silent = incomplete.map((source) => SOURCES[source] ?? source).join(' y ');

  place.replaceChildren(...[
    el('h2', { className: 'verdict', textContent: verdict }),
    el('p', { className: 'advice', textContent: advice }),
    el('div', { className: 'next' },
      forAgent && copyButton(forAgent, 'Pasar a mi agente', 'Copiado. Pégalo en tu agente'),
      shareLinks(idea, post),
    ),
    forAgent && el('details', { className: 'peek' },
      el('summary', { textContent: 'Ver el texto para tu agente' }),
      el('pre', { textContent: forAgent, tabIndex: 0 }),
    ),
    silent && el('p', { className: 'note', textContent: `Faltan resultados de ${silent}. Prueba otra vez en un minuto.` }),
    // With nothing close, telling us is the most useful thing left to do, so it goes first.
    !anyClose && report(idea, missing),
    first,
    retoBlock(retoX),
    ...others,
    anyClose && report(idea, missing),
  ].filter(Boolean));
}
