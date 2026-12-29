/** Tabs and playback of the examples. The page already holds their final state, so without this nothing is missing. */
import { decide, finish, kindOf, playScene, STEPS } from './escenas.js';

const tabs = [...document.querySelectorAll('[role=tab]')];
const player = document.getElementById('player');
const play = document.getElementById('play');
const now = document.getElementById('now');
const bars = document.getElementById('bars');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const panelOf = (tab) => document.getElementById(tab.getAttribute('aria-controls'));
const currentStage = () => panelOf(tabs.find((t) => t.ariaSelected === 'true')).querySelector('.stage');

/** The example being played. Only one plays at a time. */
let run;

class Stopped extends Error {}

/** A wait that can be paused, and that throws once the run is stopped so the scene ends there. */
const ticker = (me) => async (ms) => {
  for (let left = ms; left > 0 || me.paused;) {
    const from = performance.now();
    await new Promise((r) => setTimeout(r, Math.min(Math.max(left, 16), 60)));
    if (me.stopped) throw new Stopped();
    if (!me.paused) left -= performance.now() - from;
  }
};

function showStep(stage, n) {
  const steps = STEPS[kindOf(stage)];
  now.textContent = steps[n];
  bars.replaceChildren(...steps.map((_, i) => {
    const bar = document.createElement('i');
    bar.classList.toggle('on', i <= n);
    return bar;
  }));
}

function showState() {
  play.textContent = run.done ? 'Repetir' : run.paused ? 'Seguir' : 'Pausar';
  run.stage.classList.toggle('held', run.paused);
}

function stop() {
  if (!run || run.done) return;
  run.stopped = true;
  run.done = true;
  run.paused = false;
  finish(run.stage);
}

async function start(stage) {
  stop();
  const me = { stage, paused: false, stopped: false, done: false };
  run = me;
  // On a phone the explanation comes next, so the controls go right under the example.
  stage.after(player);
  showState();
  try {
    await playScene(stage, ticker(me), (n) => showStep(stage, n));
    me.done = true;
    showState();
  } catch (e) {
    if (!(e instanceof Stopped)) throw e;
  }
}

function choose(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.ariaSelected = String(on);
    t.tabIndex = on ? 0 : -1;
    panelOf(t).hidden = !on;
  }
  if (!still) start(currentStage());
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

// The four ways out are real buttons: pressing one ends the example and shows what comes next.
for (const pick of document.querySelectorAll('.picks button')) {
  pick.onclick = () => {
    const stage = pick.closest('.stage');
    if (run && !run.done) {
      stop();
      showState();
      showStep(stage, STEPS.chat.length - 1);
    }
    decide(stage, pick);
  };
}

if (!still) {
  player.hidden = false;
  play.onclick = () => {
    if (!run || run.done) return start(currentStage());
    run.paused = !run.paused;
    showState();
  };
  // Wait until it is on screen: an example nobody saw start is only noise.
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    if (!run) start(currentStage());
  }, { threshold: 0.45 });
  seen.observe(document.querySelector('.stage'));
}
