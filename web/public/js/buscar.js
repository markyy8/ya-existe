/** The search box. The idea lives in the address, so a search can be shared and the back button works. */
import { showResults } from './resultados.js';

const ERRORS = {
  length: 'Escribe tu idea en una frase de entre 3 y 200 caracteres.',
  'too-many': 'Has hecho muchas búsquedas seguidas. Espera un minuto y vuelve a probar.',
  busy: 'Hay mucha gente buscando ahora. Prueba otra vez en unos segundos.',
};
const FAILED = 'La búsqueda ha fallado. Vuelve a probar.';

const form = document.getElementById('form');
const input = document.getElementById('idea');
const button = form.querySelector('button');
const home = document.getElementById('home');
const answer = document.getElementById('answer');
const status = document.getElementById('status');
const results = document.getElementById('results');

const ideaInUrl = () => (new URLSearchParams(location.search).get('idea') ?? '').trim();

function setSearching(on) {
  document.body.classList.toggle('searching', on);
  button.disabled = on;
}

async function ask(idea) {
  try {
    const res = await fetch(`/api/idea?q=${encodeURIComponent(idea)}`);
    const body = await res.json();
    return res.ok ? { found: body } : { error: ERRORS[body.error] ?? FAILED };
  } catch {
    return { error: FAILED };
  }
}

let shown;
let latest = 0;
async function search(idea) {
  const mine = ++latest;
  shown = idea;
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
  const { found, error } = await ask(idea);
  // Another search started meanwhile, and this answer is no longer wanted.
  if (mine !== latest) return;
  if (found) showResults(results, found);
  status.textContent = error ?? '';
  setSearching(false);
}

form.onsubmit = (e) => {
  e.preventDefault();
  const idea = input.value.trim();
  // On a phone the keyboard would stay open on top of the results.
  input.blur();
  if (idea !== ideaInUrl()) history.pushState({}, '', `/?idea=${encodeURIComponent(idea)}`);
  search(idea);
};
// Links inside the page also fire this, and they must not search again.
addEventListener('popstate', () => {
  if (ideaInUrl() !== shown) search(ideaInUrl());
});
search(ideaInUrl());
