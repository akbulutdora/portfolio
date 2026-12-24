// The project deck: Next One's gesture. The current card is thrown away in any
// direction and the next one grows into its place. Interruptible: the new card
// can be grabbed while the old one is still leaving.
const hero = document.querySelector('.hero');
const list = hero.querySelector('.deck ol');
const cards = [...list.children];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const THROW = 90;        // px of travel that counts as a skip
const FLICK = 0.45;      // px/ms that counts as one, however short
let at = 0;

function place() {
  cards.forEach((card, i) => {
    const slot = (i - at + cards.length) % cards.length;
    if (card.classList.contains('gone') && slot > 1) return;   // still flying
    card.classList.remove('gone');
    card.classList.toggle('current', slot === 0);
    card.classList.toggle('next', slot === 1);
    card.hidden = slot > 1;
    card.inert = slot !== 0;
  });
  hero.className = 'hero ' + cards[at].dataset.themeName;
}

function skip(dx = -1, dy = 0, speed = 1.6) {
  const card = cards[at];
  const hadFocus = card.contains(document.activeElement);
  at = (at + 1) % cards.length;
  if (!reduced.matches) {
    const length = Math.hypot(dx, dy) || 1;
    const reach = Math.max(innerWidth * 0.7, 700);
    const x = dx / length * reach, y = dy / length * reach;
    const from = getComputedStyle(card).transform;
    card.classList.add('gone');
    card.style.transform = '';
    const flight = card.animate(
      [{ transform: from, opacity: 1 }, { transform: `translate(${x}px,${y}px) rotate(${x / 60}deg)`, opacity: 0 }],
      { duration: Math.max(220, Math.min(420, reach / speed)), easing: 'cubic-bezier(.2,.6,.4,1)' });
    flight.onfinish = () => { card.classList.remove('gone'); place(); };
  }
  place();
  if (hadFocus) cards[at].querySelector('a').focus({ preventScroll: true });
}

let drag = null, movedAt = 0;
list.addEventListener('pointerdown', e => {
  const card = cards[at];
  if (e.button || !card.contains(e.target)) return;
  const now = new DOMMatrix(getComputedStyle(card).transform);
  card.getAnimations().forEach(a => a instanceof CSSTransition || a.cancel());
  drag = { card, id: e.pointerId, x: e.clientX - now.e, y: e.clientY - now.f, dx: now.e, dy: now.f, vx: 0, vy: 0, t: e.timeStamp, moved: false };
});
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.pointerType === 'touch' ? 0 : e.clientY - drag.y;
  if (!drag.moved) {
    if (Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    drag.card.setPointerCapture(e.pointerId);
    drag.card.classList.add('dragging');
  }
  const dt = Math.max(1, e.timeStamp - drag.t);
  drag.vx = drag.vx * 0.6 + (dx - drag.dx) / dt * 0.4;
  drag.vy = drag.vy * 0.6 + (dy - drag.dy) / dt * 0.4;
  Object.assign(drag, { dx, dy, t: e.timeStamp });
  drag.card.style.transform = `translate(${dx}px,${dy}px) rotate(${dx / 45}deg)`;
});
function release(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const { card, dx, dy, vx, vy, moved, t } = drag;
  drag = null;
  if (!moved) return;
  movedAt = e.timeStamp;
  card.classList.remove('dragging');
  const rested = e.timeStamp - t > 80;
  const speed = rested ? 0 : Math.hypot(vx, vy);
  if (e.type === 'pointerup' && (Math.hypot(dx, dy) > THROW || speed > FLICK)) {
    return speed > FLICK ? skip(vx, vy, speed) : skip(dx, dy);
  }
  const from = card.style.transform;
  card.style.transform = '';
  if (!reduced.matches) card.animate(
    [{ transform: from }, { transform: `translate(${-dx * 0.04}px,${-dy * 0.04}px)`, offset: 0.6 }, { transform: 'none' }],
    { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' });
}
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
// A drag that ends over the link must not also open it.
list.addEventListener('click', e => { if (e.timeStamp - movedAt < 50) e.preventDefault(); }, true);

document.getElementById('skip').addEventListener('click', () => skip());
list.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); skip(e.key === 'ArrowRight' ? 1 : -1); }
});
place();
