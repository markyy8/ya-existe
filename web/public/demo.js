/** Plays the examples. The page already holds their final state, so without this script nothing is missing. */
const tabs = [...document.querySelectorAll('[role=tab]')];
const play = document.getElementById('play');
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
  stage.querySelector('.picks span')?.classList.add('chosen');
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
    $('.picks span').classList.remove('chosen');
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
    show($('.call'));
    stage.classList.add('rolling');
    for (const c of chips) {
      await tick(380);
      show(c);
    }
    await tick(400);
    stage.classList.remove('rolling');
    for (const r of stage.querySelectorAll('.found li')) {
      show(r);
      await tick(280);
    }
    await tick(300);
    show($('.it'));
    await tick(1500);
    show($('.picks'));
    await tick(500);
    await press(stage, $('.picks span'), tick);
    $('.picks span').classList.add('chosen');
    await tick(450);
    show($('.last'));
  },
  async site(stage, tick) {
    const line = stage.querySelector('[data-type]');
    await write(typed(line), line.dataset.text.length, tick);
    await press(stage, stage.querySelector('.box i'), tick);
    stage.classList.remove('pointing');
    stage.classList.add('rolling');
    await tick(1700);
    stage.classList.remove('rolling');
    for (const s of stage.querySelectorAll('[data-step]')) {
      show(s);
      await tick(450);
    }
  },
  async term(stage, tick) {
    const line = stage.querySelector('[data-type]');
    await write(typed(line), line.dataset.text.length, tick);
    await tick(900);
    for (const s of stage.querySelectorAll('[data-step]')) {
      show(s);
      await tick(350);
    }
  },
};

async function scene(stage, tick) {
  finish(stage);
  stage.classList.add('playing');
  for (const s of stage.querySelectorAll('[data-step]')) s.classList.add('off');
  for (const n of stage.querySelectorAll('[data-type]')) typed(n)(0);
  await tick(500);
  await SCENES[Object.keys(SCENES).find((k) => stage.classList.contains(k))](stage, tick);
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

if (!calm) {
  play.hidden = false;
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

// Three separate apps come together when the section is reached.
const apps = document.getElementById('apps');
if (!calm) {
  apps.classList.add('apart');
  const near = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    near.disconnect();
    setTimeout(() => apps.classList.remove('apart'), 900);
  }, { threshold: 0.8 });
  near.observe(apps);
}
