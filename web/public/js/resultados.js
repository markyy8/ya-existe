/** Turns an answer from the API into what is seen under the search box. */
import { copyButton, copyIcon, el, https, icon, link } from './elementos.js';
import { agentText } from './para-agente.js';
import { retoBlock } from './reto-x.js';
import { card } from './tarjeta.js';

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
/** Results in sight before asking for more, so that people from Reto X are not buried. */
const IN_SIGHT = 4;

/** From here on, somebody in Reto X is doing the same thing, and not just something related. */
const SAME = 0.85;
/** `minlength` counts the spaces at the ends, and the API does not. */
const THREE_LETTERS = '\\s*\\S.+\\S\\s*';
const and = new Intl.ListFormat('es');

/** In the order the API gives: it knows more about each project than the page does. */
function list(matches) {
  const rest = matches.slice(IN_SIGHT);
  return el('section', { className: 'group' },
    el('h2', { textContent: 'Lo que hemos encontrado' }),
    el('ul', {}, ...matches.slice(0, IN_SIGHT).map(card)),
    rest.length > 0 && el('details', {},
      el('summary', { textContent: rest.length === 1 ? 'Ver otro más' : `Ver otros ${rest.length}` }),
      el('ul', {}, ...rest.map(card)),
    ),
  );
}

/** Most catalogues are in English. A bad translation spoils the search, so it is shown and can be fixed. */
function translation(english, searchAgain) {
  const input = el('input', { name: 'en', value: english, required: true, minLength: 3, maxLength: 200, pattern: THREE_LETTERS, title: 'Escribe al menos 3 letras', autocomplete: 'off', lang: 'en' });
  const form = el('form', { className: 'fix' },
    el('label', {}, 'Tu idea en inglés', input),
    el('button', { textContent: 'Repetir la búsqueda' }),
  );
  form.onsubmit = (e) => {
    e.preventDefault();
    searchAgain(input.value.trim());
  };
  return el('details', { className: 'peek' },
    el('summary', {}, icon('search'), el('b', { textContent: english, lang: 'en' }), ' ', el('u', { textContent: 'Corregir' })),
    form,
  );
}

/** What the page says about the search as a whole. */
function summary(idea, matches, silent) {
  // X allows 280 characters, and the link takes 24.
  const quoted = idea.length > 140 ? `${idea.slice(0, 139).trimEnd()}…` : idea;
  const close = matches.filter((m) => m.close).length;
  if (close === 1) {
    return {
      verdict: 'Hay un proyecto muy parecido.',
      advice: 'Pruébalo antes de empezar.',
      post: `Mi idea: "${quoted}". Ya hay un proyecto muy parecido, así que no empiezo de cero.`,
      missing: '¿Falta algo o sobra algo?',
    };
  }
  if (close) {
    return {
      verdict: `Hay ${close} proyectos muy parecidos.`,
      advice: 'Pruébalos antes de empezar.',
      post: `Mi idea: "${quoted}". Ya hay ${close} proyectos muy parecidos, así que no empiezo de cero.`,
      missing: '¿Falta algo o sobra algo?',
    };
  }
  const weak = matches.filter((m) => m.weak).length;
  if (weak) {
    return {
      verdict: weak === 1 ? 'Ya hay uno muy parecido.' : `Ya hay ${weak} muy parecidos.`,
      advice: weak === 1 ? 'Poco usado o parado. ¿Y si lo retomas?' : 'Poco usados o parados. ¿Y si retomas uno?',
      post: `Mi idea: "${quoted}". Ya la ha empezado alguien, así que no empiezo de cero.`,
      missing: '¿Sabes de alguno mejor?',
    };
  }
  const post = `He comprobado si mi idea ya existe: "${quoted}".`;
  if (matches.length) {
    return {
      verdict: 'Nada igual, pero no empiezas de cero.',
      advice: 'Esto resuelve una parte.',
      post,
      missing: '¿Sabes de algo que se parezca más?',
    };
  }
  // Nothing found is only news if everyone answered.
  if (silent) {
    return {
      verdict: 'Ahora mismo no lo sabemos.',
      advice: 'Hay muchas búsquedas a la vez. Prueba en un minuto.',
      post,
      missing: '¿Conoces algo parecido?',
    };
  }
  return {
    verdict: 'No hemos encontrado nada parecido.',
    advice: 'Puede que sea nueva. Prueba con otras palabras.',
    post,
    missing: '¿Sabes de algo que debería haber salido?',
  };
}

function iconLink(url, sign, label) {
  const a = Object.assign(link(url, '', 'icon'), { title: label, ariaLabel: label });
  a.append(icon(sign));
  return a;
}

function shareLinks(idea, post) {
  const onX = new URL('https://x.com/intent/post');
  onX.searchParams.set('text', post);
  // Someone running the site on their own computer has no address worth sharing.
  if (https(location.href)) onX.searchParams.set('url', location.href);
  const google = `https://www.google.com/search?q=${encodeURIComponent(idea)}`;
  return el('p', { className: 'share' },
    iconLink(onX.href, 'x', 'Compartir en X'),
    copyIcon(location.href, 'Copiar enlace', 'link'),
    Object.assign(link(google, 'Google'), { ariaLabel: 'Buscar en Google' }),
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
  el('p', { className: 'help' }, `${question} `, link(reportUrl(idea), 'Cuéntanoslo en GitHub'));

/** `searchAgain` receives the idea in English, as the reader corrects it. */
export function showResults(place, { idea, english, matches, incomplete = [], retoX }, searchAgain) {
  const forAgent = matches.length > 0 && agentText(idea, matches, location.href);
  const anyClose = matches.some((m) => m.close);
  // With nothing solid to use in the catalogues, the neighbour who has it done is the best answer.
  const neighbourFirst = !anyClose && (retoX ?? []).some((p) => p.similarity >= SAME);
  const silent = and.format(incomplete.map((source) => SOURCES[source] ?? source));
  const { verdict, advice, post, missing } = summary(idea, matches, silent);
  const heading = el('h2', { className: 'verdict', textContent: verdict, tabIndex: -1 });

  place.replaceChildren(...[
    heading,
    el('p', { className: 'advice', textContent: advice }),
    el('div', { className: 'next' },
      forAgent && copyButton(forAgent, 'Pasar a mi agente', 'Copiado. Pégalo en tu agente'),
      shareLinks(idea, post),
    ),
    english && english.toLowerCase() !== idea.toLowerCase() && translation(english, searchAgain),
    silent && el('p', { className: 'note', textContent: `No ${incomplete.length === 1 ? 'ha' : 'han'} respondido ${silent}. Prueba en un minuto.` }),
    neighbourFirst && retoBlock(retoX),
    matches.length > 0 && list(matches),
    !neighbourFirst && retoBlock(retoX),
    report(idea, missing),
  ].filter(Boolean));
  // A screen reader reads the verdict, and the keyboard goes on from here.
  heading.focus({ preventScroll: true });
}
