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
  stage.classList.remove('playing', 'rolling');
  for (const n of stage.querySelectorAll('[data-step]')) n.classList.remove('off');
  for (const n of stage.querySelectorAll('[data-type]')) typed(n)(Infinity);
}

async function scene(stage, tick) {
  const steps = [...stage.querySelectorAll('[data-step]')];
  const line = stage.querySelector('[data-type]');
  const write = typed(line);
  const own = line.closest('[data-step]');
  stage.classList.add('playing');
  steps.forEach((s) => s.classList.toggle('off', s !== own));
  write(0);
  await tick(500);
  for (let n = 1; n <= line.dataset.text.length; n++) {
    write(n);
    await tick(34);
  }
  await tick(350);
  stage.classList.add('rolling');
  const rest = steps.filter((s) => s !== own);
  if (rest[0].classList.contains('call')) rest.shift().classList.remove('off');
  await tick(1700);
  stage.classList.remove('rolling');
  for (const s of rest) {
    s.classList.remove('off');
    await tick(s.classList.contains('it') ? 1300 : 650);
  }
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
