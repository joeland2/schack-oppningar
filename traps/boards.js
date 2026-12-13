// The traps index: each trap's board plays its critical moments, the last moves up to the slip (??)
// and the move that punishes it (!!): once when it scrolls into view, over and over while hovered.
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm';
import { drawBoard } from '../board.js';

const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LEAD = 3; // moves shown before the slip
function show(el, n) {
  const moves = el.dataset.moves.split(' '), slip = moves.length - 2, g = new Chess();
  let last = null;
  for (const m of moves.slice(0, n)) last = g.move(m);
  const mark = n - 1 === slip ? { sq: last.to, kind: 'blunder' } : n - 1 === slip + 1 ? { sq: last.to, kind: 'brilliant' } : null;
  drawBoard(el, g, { side: el.dataset.side, last, mark });
}
function play(el, loop) {
  const moves = el.dataset.moves.split(' '), run = String(Number(el.dataset.run || 0) + 1);
  el.dataset.run = run;
  let n = Math.max(0, moves.length - 1 - LEAD);
  const step = () => {
    if (el.dataset.run !== run) return;
    show(el, n);
    if (n++ < moves.length) setTimeout(step, n === moves.length ? 900 : 650); // a beat on the slip before the punishment
    else if (loop) { n = Math.max(0, moves.length - 1 - LEAD); setTimeout(step, 1800); }
  };
  step();
}
const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { seen.unobserve(e.target); play(e.target, false); } }), { threshold: 0.6 });
for (const el of document.querySelectorAll('.trap-mini')) {
  show(el, el.dataset.moves.split(' ').length);
  if (REDUCE) continue;
  seen.observe(el);
  const a = el.closest('a');
  a.addEventListener('mouseenter', () => play(el, true));
  a.addEventListener('mouseleave', () => { el.dataset.run = String(Number(el.dataset.run) + 1); show(el, el.dataset.moves.split(' ').length); });
}
