/** The search box. The idea lives in the address, so a search can be shared and the back button works. */
import { el } from './elementos.js';
import { showResults } from './resultados.js';

const ERRORS = {
  length: 'Escribe tu idea en una frase de entre 3 y 200 caracteres.',
  'too-many': 'Has hecho muchas búsquedas seguidas. Espera un minuto y pulsa «Volver a probar».',
  busy: 'Hay mucha gente buscando ahora. Espera unos segundos y pulsa «Volver a probar».',
};
const FAILED = 'La búsqueda ha fallado. Pulsa «Volver a probar» y, si sigue igual, espera unos minutos.';
const OFFLINE = 'No hemos podido conectar. Comprueba tu conexión y pulsa «Volver a probar».';

const form = document.getElementById('form');
const input = document.getElementById('idea');
const button = form.querySelector('button');
const home = document.getElementById('home');
const answer = document.getElementById('answer');
const status = document.getElementById('status');
const results = document.getElementById('results');

/** What the address asks for: the idea and, if the reader corrected it, its translation. */
function asked() {
  const params = new URLSearchParams(location.search);
  return { idea: (params.get('idea') ?? '').trim(), en: (params.get('en') ?? '').trim() };
}

function go(idea, en) {
  const params = new URLSearchParams({ idea, ...(en && { en }) });
  if (`?${params}` !== location.search) history.pushState({}, '', `/?${params}`);
  search();
}

function setSearching(on) {
  document.body.classList.toggle('searching', on);
  button.disabled = on;
}

async function ask(idea, en) {
  const params = new URLSearchParams({ q: idea, ...(en && { en }) });
  let res;
  try {
    res = await fetch(`/api/idea?${params}`);
  } catch {
    return { error: OFFLINE };
  }
  const body = await res.json().catch(() => ({}));
  return res.ok && body.matches ? { found: body } : { error: ERRORS[body.error] ?? FAILED };
}

function showError(message) {
  status.textContent = message;
  if (message === ERRORS.length) return input.focus();
  const retry = el('button', { type: 'button', className: 'go', textContent: 'Volver a probar' });
  retry.onclick = search;
  results.replaceChildren(retry);
  retry.focus();
}

let shown;
let latest = 0;
async function search() {
  const { idea, en } = asked();
  const mine = ++latest;
  shown = location.search;
  input.value = idea;
  document.title = idea ? `${idea} · ¿Ya existe?` : '¿Ya existe?';
  home.hidden = Boolean(idea);
  answer.hidden = !idea;
  document.body.classList.toggle('asked', Boolean(idea));
  results.replaceChildren();
  status.textContent = '';
  setSearching(Boolean(idea));
  if (!idea) return;

  scrollTo({ top: 0, behavior: 'instant' });
  status.textContent = 'Buscando en GitHub, npm y otros catálogos…';
  const { found, error } = await ask(idea, en);
  // Another search started meanwhile, and this answer is no longer wanted.
  if (mine !== latest) return;
  setSearching(false);
  status.textContent = '';
  if (error) showError(error);
  else showResults(results, found, (english) => go(idea, english));
}

form.onsubmit = (e) => {
  e.preventDefault();
  // On a phone the keyboard would stay open on top of the results.
  input.blur();
  go(input.value.trim());
};
// Links inside the page also fire this, and they must not search again.
addEventListener('popstate', () => {
  if (location.search !== shown) search();
});
search();
