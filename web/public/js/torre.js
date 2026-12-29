/** The tower: the scroll picks a moment of the story, and css/torre.css moves the pieces. */
const TODAY = 7;
const TOGETHER = 8;

const tower = document.querySelector('.tower');
const art = tower.querySelector('.art');
const stack = tower.querySelector('.stack');
const layers = [...tower.querySelectorAll('.layer')];
const pieces = [...tower.querySelectorAll('.app')];
const moments = [...tower.querySelectorAll('.tale li')];
let current;

/** Tells the CSS how far each piece flies. Offsets ignore transforms, so this is right at any moment. */
function measure() {
  tower.style.setProperty('--mid', `${(art.clientWidth - stack.offsetWidth) / 2}px`);
  for (const piece of pieces) {
    const slot = tower.querySelector(`[data-slot=${piece.dataset.to}]`);
    piece.style.setProperty('--dx', `${slot.offsetLeft - piece.offsetLeft}px`);
    piece.style.setProperty('--dy', `${slot.offsetTop - piece.offsetTop}px`);
  }
}

function momentOnScreen() {
  const { top, height } = tower.getBoundingClientRect();
  const progress = -top / (height - innerHeight);
  return Math.max(0, Math.min(moments.length - 1, Math.floor(progress * moments.length)));
}

function update() {
  const moment = momentOnScreen();
  if (moment === current) return;
  current = moment;
  for (const [i, text] of moments.entries()) text.classList.toggle('on', i === moment);
  // The first piece is already there, so nobody arrives to an empty screen.
  for (const layer of layers) layer.classList.toggle('on', layer.dataset.at <= Math.max(1, moment));
  tower.classList.toggle('now', moment >= TODAY);
  tower.classList.toggle('up', moment === TOGETHER);
}

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tooShort = matchMedia('(max-height: 30rem)').matches;
// Otherwise the tower stays as the page brings it: finished.
if (!still && !tooShort) {
  tower.classList.add('live');
  // Also runs when the page comes back from the results, where the tower had no size.
  new ResizeObserver(() => {
    measure();
    update();
  }).observe(art);
  addEventListener('scroll', update, { passive: true });
}
