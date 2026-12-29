/** Plays the examples. The page already holds their final state, so without this script nothing is missing. */
const tabs = [...document.querySelectorAll('[role=tab]')];
const play = document.getElementById('play');
const player = document.getElementById('player');
const now = document.getElementById('now');
const bars = document.getElementById('bars');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let run;

class Stopped extends Error {}

function start(stage) {
  run?.stop();
  const me = { paused: false, done: false, stopped: false, stop() { this.stopped = true; finish(stage); } };
  run = me;
  const tick = async (ms) => {
    for (let left = ms; left > 0 || me.paused;) {
      const from = performance.now();
      await new Promise((r) => setTimeout(r, Math.min(Math.max(left, 16), 60)));
      if (me.stopped) throw new Stopped();
      if (!me.paused) left -= performance.now() - from;
    }
  };
  // On a phone the explanation comes next, so the controls go right under the demo.
  stage.after(player);
  label();
  scene(stage, tick).then(() => {
    me.done = true;
    label();
  }, (e) => { if (!(e instanceof Stopped)) throw e; });
}

/** Typed text keeps its full width from the start, so nothing jumps. */
function typed(node) {
  const text = node.dataset.text ??= node.textContent;
  return (n) => {
    const rest = document.createElement('span');
    rest.className = 'rest';
    rest.textContent = text.slice(n);
    node.replaceChildren(text.slice(0, n), n < text.length ? rest : '');
  };
}

function finish(stage) {
  stage.classList.remove('playing', 'rolling', 'typing', 'pointing');
  for (const n of stage.querySelectorAll('.off')) n.classList.remove('off');
  for (const n of stage.querySelectorAll('[data-type]')) typed(n)(Infinity);
  const say = stage.querySelector('.say');
  if (say) say.textContent = say.dataset.idle ?? say.textContent;
  if (stage.matches('.chat')) decide(stage, stage.querySelector('.picks button:last-child'));
}

/** What the agent answers to each of the four ways out. */
function decide(stage, pick) {
  for (const b of stage.querySelectorAll('.picks button')) b.classList.toggle('chosen', b === pick);
  stage.querySelector('.last').textContent = pick.dataset.reply;
}

const STEPS = {
  chat: ['Pides algo a tu agente', 'Mira en todos los catálogos', 'Te cuenta lo que hay', 'Tú decides'],
  site: ['Escribes tu idea', 'Buscamos en todos los catálogos', 'Ves lo que ya hay hecho'],
  term: ['Escribes la orden', 'Ves lo que ya hay hecho'],
};
const kind = (stage) => Object.keys(STEPS).find((k) => stage.classList.contains(k));
function at(stage, n) {
  const steps = STEPS[kind(stage)];
  now.textContent = steps[n];
  bars.replaceChildren(...steps.map((_, i) => Object.assign(document.createElement('i'), { className: i <= n ? 'on' : '' })));
}

const show = (n) => n.classList.remove('off');

/** Moves the pointer onto something in the scene and presses it. */
async function press(stage, target, tick) {
  const cursor = stage.querySelector('.cursor');
  const box = stage.getBoundingClientRect();
  const at = target.getBoundingClientRect();
  cursor.style.transform = `translate(${at.left - box.left + at.width * 0.6}px, ${at.top - box.top + at.height * 0.45}px)`;
  stage.classList.add('pointing');
  await tick(750);
  target.classList.add('pressed');
  await tick(180);
  target.classList.remove('pressed');
}

async function write(put, length, tick) {
  for (let n = 0; n <= length; n++) {
    put(n);
    await tick(34);
  }
}

const SCENES = {
  async chat(stage, tick) {
    const $ = (s) => stage.querySelector(s);
    const say = $('.say');
    const chips = [...stage.querySelectorAll('.call li')];
    say.dataset.idle ??= say.textContent;
    chips.forEach((c) => c.classList.add('off'));
    $('.picks .chosen').classList.remove('chosen');
    const pick = $('.picks button:last-child');
    stage.style.setProperty('--up', `${20 - $('.box').offsetTop}px`);
    stage.classList.add('typing');
    const text = $('.me').textContent;
    await write((n) => {
      say.textContent = text.slice(0, n);
      say.scrollLeft = say.scrollWidth;
    }, text.length, tick);
    await press(stage, $('.box i'), tick);
    say.textContent = say.dataset.idle;
    say.scrollLeft = 0;
    stage.classList.remove('typing', 'pointing');
    show($('.me'));
    await tick(500);
    at(stage, 1);
    show($('.call'));
    stage.classList.add('rolling');
    for (const c of chips) {
      await tick(380);
      show(c);
    }
    await tick(400);
    stage.classList.remove('rolling');
    at(stage, 2);
    for (const r of stage.querySelectorAll('.found li')) {
      show(r);
      await tick(280);
    }
    await tick(300);
    show($('.it'));
    await tick(1500);
    show($('.picks'));
    at(stage, 3);
    await tick(500);
    await press(stage, pick, tick);
    decide(stage, pick);
    await tick(450);
    show($('.last'));
  },
  async site(stage, tick) {
    const line = stage.querySelector('[data-type]');
    await write(typed(line), line.dataset.text.length, tick);
    await press(stage, stage.querySelector('.box i'), tick);
    stage.classList.remove('pointing');
    stage.classList.add('rolling');
    at(stage, 1);
    await tick(1700);
    stage.classList.remove('rolling');
    at(stage, 2);
    for (const s of stage.querySelectorAll('[data-step]')) {
      show(s);
      await tick(450);
    }
  },
  async term(stage, tick) {
    const line = stage.querySelector('[data-type]');
    await write(typed(line), line.dataset.text.length, tick);
    await tick(900);
    at(stage, 1);
    for (const s of stage.querySelectorAll('[data-step]')) {
      show(s);
      await tick(350);
    }
  },
};

async function scene(stage, tick) {
  finish(stage);
  stage.classList.add('playing');
  at(stage, 0);
  for (const s of stage.querySelectorAll('[data-step]')) s.classList.add('off');
  for (const n of stage.querySelectorAll('[data-type]')) typed(n)(0);
  await tick(500);
  await SCENES[kind(stage)](stage, tick);
  await tick(400);
  finish(stage);
}

const label = () => (play.textContent = run.done ? 'Repetir' : run.paused ? 'Seguir' : 'Pausar');
const stageOf = (tab) => document.getElementById(tab.getAttribute('aria-controls')).querySelector('.stage');
const current = () => tabs.find((t) => t.ariaSelected === 'true');

function choose(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.ariaSelected = String(on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  }
  if (!calm) start(stageOf(tab));
}

for (const [i, tab] of tabs.entries()) {
  tab.onclick = () => choose(tab);
  tab.onkeydown = (e) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    const next = tabs[(i + move + tabs.length) % tabs.length];
    choose(next);
    next.focus();
  };
}

// The four answers are real buttons: pressing one stops the example and shows what comes next.
for (const b of document.querySelectorAll('.picks button')) {
  b.onclick = () => {
    const stage = b.closest('.stage');
    if (run && !run.done) {
      run.stop();
      run.done = true;
      label();
      at(stage, 3);
    }
    decide(stage, b);
  };
}

if (!calm) {
  player.hidden = false;
  play.onclick = () => {
    if (!run || run.done) return start(stageOf(current()));
    run.paused = !run.paused;
    stageOf(current()).classList.toggle('held', run.paused);
    label();
  };
  // Wait until it is on screen: a demo nobody saw start is only noise.
  const seen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    seen.disconnect();
    if (!run) start(stageOf(current()));
  }, { threshold: 0.45 });
  seen.observe(document.querySelector('.stage'));
}

/** The tower: the scroll picks one of nine moments, and CSS moves the pieces. */
const tower = document.querySelector('.tower');
const moments = [...tower.querySelectorAll('.tale li')];
if (!calm && matchMedia('(min-height: 30rem)').matches) {
  const art = tower.querySelector('.art');
  const stack = tower.querySelector('.stack');
  const pieces = [...tower.querySelectorAll('.app')];
  const layers = [...tower.querySelectorAll('.layer')];
  let moment = -1;
  // offsetLeft and offsetTop ignore transforms, so this is right at any moment.
  const measure = () => {
    tower.style.setProperty('--mid', `${(art.clientWidth - stack.offsetWidth) / 2}px`);
    for (const p of pieces) {
      const slot = tower.querySelector(`[data-slot=${p.dataset.to}]`);
      p.style.setProperty('--dx', `${slot.offsetLeft - p.offsetLeft}px`);
      p.style.setProperty('--dy', `${slot.offsetTop - p.offsetTop}px`);
    }
  };
  const update = () => {
    const { top, height } = tower.getBoundingClientRect();
    if (!height) return;
    const next = Math.max(0, Math.min(moments.length - 1, Math.floor((-top / (height - innerHeight)) * moments.length)));
    if (next === moment) return;
    moment = next;
    moments.forEach((m, i) => m.classList.toggle('on', i === moment));
    // The first piece is already there, so nobody arrives to an empty screen.
    for (const l of layers) l.classList.toggle('on', l.dataset.at <= Math.max(1, moment));
    tower.classList.toggle('now', moment >= 7);
    tower.classList.toggle('up', moment === 8);
  };
  tower.classList.add('live');
  new ResizeObserver(() => { measure(); update(); }).observe(art);
  addEventListener('scroll', update, { passive: true });
  update();
}
