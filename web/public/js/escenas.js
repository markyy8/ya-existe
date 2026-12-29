/** What happens in each example. A scene only moves its own stage, and waits with the tick it is given. */

/** The steps named under the example while it plays. */
export const STEPS = {
  chat: ['Pides algo a tu agente', 'Mira en todos los catálogos', 'Te cuenta lo que hay', 'Tú decides'],
  site: ['Escribes tu idea', 'Buscamos en todos los catálogos', 'Ves lo que ya hay hecho'],
  term: ['Escribes la orden', 'Ves lo que ya hay hecho'],
};
export const kindOf = (stage) => Object.keys(STEPS).find((kind) => stage.classList.contains(kind));

const show = (node) => node.classList.remove('off');

/** Typed text keeps its full width from the start, so nothing jumps. */
function typeUpTo(node, length) {
  const text = node.dataset.text ??= node.textContent;
  const rest = Object.assign(document.createElement('span'), { className: 'rest', textContent: text.slice(length) });
  node.replaceChildren(text.slice(0, length), length < text.length ? rest : '');
}

async function type(length, put, tick) {
  for (let n = 0; n <= length; n++) {
    put(n);
    await tick(34);
  }
}

/** Moves the pointer onto something in the scene and presses it. */
async function press(stage, target, tick) {
  const box = stage.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const x = to.left - box.left + to.width * 0.6;
  const y = to.top - box.top + to.height * 0.45;
  stage.querySelector('.cursor').style.transform = `translate(${x}px, ${y}px)`;
  stage.classList.add('pointing');
  await tick(750);
  target.classList.add('pressed');
  await tick(180);
  target.classList.remove('pressed');
}

async function showSteps(stage, pause, tick) {
  for (const step of stage.querySelectorAll('[data-step]')) {
    show(step);
    await tick(pause);
  }
}

/** Marks one of the four ways out and writes what the agent answers to it. */
export function decide(stage, pick) {
  for (const b of stage.querySelectorAll('.picks button')) b.classList.toggle('chosen', b === pick);
  stage.querySelector('.last').textContent = pick.dataset.reply;
}

/** Leaves the stage as the page brings it: with everything on show. */
export function finish(stage) {
  stage.classList.remove('playing', 'rolling', 'typing', 'pointing', 'held');
  for (const node of stage.querySelectorAll('.off')) show(node);
  for (const node of stage.querySelectorAll('[data-type]')) typeUpTo(node, Infinity);
  if (kindOf(stage) === 'chat') {
    const say = stage.querySelector('.say');
    say.textContent = say.dataset.idle ?? say.textContent;
    decide(stage, stage.querySelector('.picks button:last-child'));
  }
}

const SCENES = {
  async chat(stage, tick, step) {
    const $ = (selector) => stage.querySelector(selector);
    const say = $('.say');
    const message = $('.me').textContent;
    const sources = [...stage.querySelectorAll('.call li')];
    const pick = $('.picks button:last-child');
    say.dataset.idle ??= say.textContent;
    for (const source of sources) source.classList.add('off');
    pick.classList.remove('chosen');

    stage.style.setProperty('--up', `${20 - $('.box').offsetTop}px`);
    stage.classList.add('typing');
    await type(message.length, (n) => {
      say.textContent = message.slice(0, n);
      say.scrollLeft = say.scrollWidth;
    }, tick);
    await press(stage, $('.box i'), tick);
    say.textContent = say.dataset.idle;
    say.scrollLeft = 0;
    stage.classList.remove('typing', 'pointing');
    show($('.me'));
    await tick(500);

    step(1);
    show($('.call'));
    stage.classList.add('rolling');
    for (const source of sources) {
      await tick(380);
      show(source);
    }
    await tick(400);
    stage.classList.remove('rolling');

    step(2);
    for (const found of stage.querySelectorAll('.found li')) {
      show(found);
      await tick(280);
    }
    await tick(300);
    show($('.it'));
    await tick(1500);

    step(3);
    show($('.picks'));
    await tick(500);
    await press(stage, pick, tick);
    decide(stage, pick);
    await tick(450);
    show($('.last'));
  },

  async site(stage, tick, step) {
    const line = stage.querySelector('[data-type]');
    await type(line.dataset.text.length, (n) => typeUpTo(line, n), tick);
    await press(stage, stage.querySelector('.box i'), tick);
    stage.classList.remove('pointing');

    step(1);
    stage.classList.add('rolling');
    await tick(1700);
    stage.classList.remove('rolling');

    step(2);
    await showSteps(stage, 450, tick);
  },

  async term(stage, tick, step) {
    const line = stage.querySelector('[data-type]');
    await type(line.dataset.text.length, (n) => typeUpTo(line, n), tick);
    await tick(900);

    step(1);
    await showSteps(stage, 350, tick);
  },
};

export async function playScene(stage, tick, step) {
  finish(stage);
  stage.classList.add('playing');
  for (const node of stage.querySelectorAll('[data-step]')) node.classList.add('off');
  for (const node of stage.querySelectorAll('[data-type]')) typeUpTo(node, 0);
  step(0);
  await tick(500);
  await SCENES[kindOf(stage)](stage, tick, step);
  await tick(400);
  finish(stage);
}
