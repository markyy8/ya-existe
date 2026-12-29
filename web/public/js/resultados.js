/** Turns an answer from the API into what is seen under the search box. */
import { copyButton, el, https, link } from './elementos.js';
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
    el('summary', {}, 'Hemos buscado: ', el('b', { textContent: english, lang: 'en' }), '. ', el('u', { textContent: 'Corregir' })),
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
      advice: 'Pruébalo y dedica tu tiempo a lo que le falta.',
      post: `Mi idea: "${quoted}". Ya hay un proyecto muy parecido, así que no empiezo de cero.`,
      missing: '¿Falta algo o sobra algo?',
    };
  }
  if (close) {
    return {
      verdict: `Hay ${close} proyectos muy parecidos.`,
      advice: 'Pruébalos y dedica tu tiempo a lo que les falta.',
      post: `Mi idea: "${quoted}". Ya hay ${close} proyectos muy parecidos, así que no empiezo de cero.`,
      missing: '¿Falta algo o sobra algo?',
    };
  }
  const weak = matches.filter((m) => m.weak).length;
  if (weak) {
    return {
      verdict: weak === 1 ? 'Ya hay uno muy parecido.' : `Ya hay ${weak} muy parecidos.`,
      advice: 'Se usan poco o llevan tiempo parados. Quizá puedas retomar uno en vez de empezar otro.',
      post: `Mi idea: "${quoted}". Ya la ha empezado alguien, así que no empiezo de cero.`,
      missing: '¿Sabes de alguno mejor?',
    };
  }
  const post = `He comprobado si mi idea ya existe: "${quoted}".`;
  if (matches.length) {
    return {
      verdict: 'Nada igual, pero no empiezas de cero.',
      advice: 'Estos proyectos resuelven una parte o algo cercano.',
      post,
      missing: '¿Sabes de algo que se parezca más?',
    };
  }
  // Nothing found is only news if everyone answered.
  if (silent) {
    return {
      verdict: 'Ahora mismo no lo sabemos.',
      advice: 'Hay muchas búsquedas a la vez. Espera un minuto y vuelve a buscar.',
      post,
      missing: '¿Conoces algo parecido?',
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
    forAgent && el('details', { className: 'peek' },
      el('summary', { textContent: 'Ver el texto para tu agente' }),
      el('pre', { textContent: forAgent, tabIndex: 0 }),
    ),
    english && english.toLowerCase() !== idea.toLowerCase() && translation(english, searchAgain),
    silent && el('p', { className: 'note', textContent: `No ${incomplete.length === 1 ? 'ha' : 'han'} respondido ${silent}. Prueba en un minuto.` }),
    // With nothing close, telling us is the most useful thing left to do, so it goes first.
    !anyClose && report(idea, missing),
    neighbourFirst && retoBlock(retoX),
    matches.length > 0 && list(matches),
    !neighbourFirst && retoBlock(retoX),
    anyClose && report(idea, missing),
  ].filter(Boolean));
  // A screen reader reads the verdict, and the keyboard goes on from here.
  heading.focus({ preventScroll: true });
}
