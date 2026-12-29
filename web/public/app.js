const $ = (id) => document.getElementById(id);
const form = $('form');
const input = $('idea');
const status = $('status');
const results = $('results');
const button = form.querySelector('button');

const GROUPS = [
  ['run', 'Úsalo ya'],
  ['build', 'Constrúyelo encima de esto'],
  ['learn', 'Aprende de cómo lo hicieron'],
];
const ERRORS = {
  length: 'Escribe tu idea en una frase de entre 3 y 200 caracteres.',
  'too-many': 'Has hecho muchas búsquedas seguidas. Espera un minuto y vuelve a probar.',
  busy: 'Hay mucha gente buscando ahora. Prueba otra vez en unos segundos.',
};
const SOURCES = { github: 'GitHub', npm: 'npm', pypi: 'PyPI', skills: 'skills.sh', 'mcp-registry': 'el registro de MCP' };
const number = new Intl.NumberFormat('es', { notation: 'compact', maximumFractionDigits: 1 });
const month = new Intl.DateTimeFormat('es', { month: 'short', year: 'numeric' });

/** Text only: everything shown here was written by strangers. */
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

function copyButton(text, label) {
  const b = el('button', { type: 'button', textContent: label });
  b.onclick = async () => {
    await navigator.clipboard.writeText(text).then(() => (b.textContent = 'Copiado'), () => (b.textContent = 'No se pudo copiar'));
    setTimeout(() => (b.textContent = label), 2000);
  };
  return b;
}

function row(m) {
  const facts = [
    m.stars ? `${number.format(m.stars)} ${m.stars === 1 ? 'estrella' : 'estrellas'}` : '',
    m.weeklyDownloads ? `${number.format(m.weeklyDownloads)} descargas/semana` : '',
    m.lastActivity ? `Activo en ${month.format(new Date(m.lastActivity))}` : '',
    m.license ? `Licencia ${m.license.startsWith('custom') ? 'propia' : m.license}` : 'Sin licencia indicada',
  ].filter(Boolean);
  const link = el('a', { textContent: m.name, target: '_blank', rel: 'noopener' });
  if (/^https?:\/\//.test(m.url)) link.href = m.url;
  return el('li', {},
    el('div', {},
      el('h3', {}, link),
      m.description && el('p', { textContent: m.description }),
      m.install && el('div', { className: 'install' }, el('code', { textContent: m.install }), copyButton(m.install, 'Copiar')),
    ),
    el('p', { className: 'facts' }, ...facts.map((f) => el('span', { textContent: f }))),
  );
}

function show({ idea, matches, incomplete }) {
  const close = matches.filter((m) => m.close).length;
  const verdict = close
    ? close === 1 ? 'Hay un proyecto muy parecido.' : `Hay ${close} proyectos muy parecidos.`
    : matches.length ? 'Nada igual, pero no empiezas de cero.' : 'No hemos encontrado nada parecido.';
  const advice = close
    ? `Ya tienes parte del camino hecho. ${close === 1 ? 'Pruébalo y dedica tu tiempo a lo que le falta' : 'Pruébalos y dedica tu tiempo a lo que les falta'}.`
    : matches.length ? 'Estos proyectos resuelven una parte o algo cercano.' : 'Puede que sea nueva. Prueba también a describirla con otras palabras.';
  const share = close ? `Mi idea: "${idea}". Ya hay ${close === 1 ? 'un proyecto muy parecido' : `${close} proyectos muy parecidos`}, así que no empiezo de cero.` : `He comprobado si mi idea ya existe: "${idea}".`;
  const post = new URL('https://x.com/intent/post');
  post.searchParams.set('text', share);
  if (!/^(localhost|127\.)/.test(location.hostname)) post.searchParams.set('url', location.href);
  const web = `https://www.google.com/search?q=${encodeURIComponent(idea)}`;

  results.replaceChildren(
    el('h2', { className: 'verdict', textContent: verdict }),
    el('p', { className: 'advice', textContent: advice }),
    el('div', { className: 'actions' },
      el('a', { href: post.href, target: '_blank', rel: 'noopener', textContent: 'Compartir en X' }),
      copyButton(location.href, 'Copiar enlace'),
      el('a', { href: web, target: '_blank', rel: 'noopener', textContent: 'Buscar apps en Google' }),
    ),
    incomplete.length ? el('p', { className: 'note', textContent: `Faltan resultados de ${incomplete.map((s) => SOURCES[s] ?? s).join(' y ')}, que no ha respondido a tiempo. Vuelve a buscar en un minuto.` }) : '',
    ...[['Lo más parecido', matches.filter((m) => m.close)], ...GROUPS.map(([use, title]) => [title, matches.filter((m) => !m.close && m.use === use)])]
      .filter(([, list]) => list.length)
      .map(([title, list]) => el('section', { className: 'group' }, el('h2', { textContent: title }), el('ul', {}, ...list.map(row)))),
    el('p', { className: 'help' }, '¿Echas algo en falta? ', el('a', { href: 'https://github.com/markyy8/ya-existe/issues', target: '_blank', rel: 'noopener', textContent: 'Ayúdanos a mejorarla en GitHub' }), '.'),
  );
}

let latest = 0;
let shown;
async function search(idea) {
  const mine = ++latest;
  shown = input.value = idea;
  document.title = idea ? `${idea} · ¿Ya existe?` : '¿Ya existe?';
  $('home').hidden = Boolean(idea);
  $('answer').hidden = !idea;
  document.body.classList.toggle('asked', Boolean(idea));
  results.replaceChildren();
  status.textContent = '';
  if (!idea) return;
  document.body.classList.add('searching');
  button.disabled = true;
  status.textContent = 'Buscando en GitHub, npm y otros catálogos…';
  let error = 'La búsqueda ha fallado. Vuelve a probar.';
  try {
    const res = await fetch(`/api/idea?q=${encodeURIComponent(idea)}`);
    const body = await res.json();
    if (mine !== latest) return;
    if (res.ok) {
      show(body);
      error = '';
    } else error = ERRORS[body.error] ?? error;
  } catch {
    if (mine !== latest) return;
  }
  status.textContent = error;
  button.disabled = false;
  document.body.classList.remove('searching');
}

const fromUrl = () => (new URLSearchParams(location.search).get('idea') ?? '').trim();
form.onsubmit = (e) => {
  e.preventDefault();
  const idea = input.value.trim();
  if (idea !== fromUrl()) history.pushState({}, '', `/?idea=${encodeURIComponent(idea)}`);
  search(idea);
};
addEventListener('popstate', () => { if (fromUrl() !== shown) search(fromUrl()); });
for (const box of document.querySelectorAll('.copy')) box.append(copyButton(box.textContent, 'Copiar'));
search(fromUrl());
