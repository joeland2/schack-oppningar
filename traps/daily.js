// Trap of the day: the position right after the opponent's slip. You play the punishing move on the
// board (drag, or click the piece and then its square); the answer shows the whole line.
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm';
import { drawBoard, enableDrag } from '../board.js';

const traps = JSON.parse(document.getElementById('daily-data').textContent);
const t = traps[Math.floor(Date.now() / 864e5) % traps.length], moves = t.moves.split(' ');
const $ = (id) => document.getElementById(id), me = t.side === 'w' ? 'White' : 'Black', them = t.side === 'w' ? 'Black' : 'White';
const g = new Chess();
let last = null, sel = null, done = false, tries = 0;
for (const m of moves.slice(0, t.slip + 1)) last = g.move(m);
const start = g.fen(), answer = new Chess(start).move(moves[t.slip + 1]);
const draw = (b = g, opts = {}) => drawBoard($('board'), b, { side: t.side, last, sel, mark: { sq: last.to, kind: 'blunder' }, ...opts });
draw();
$('daily-turn').textContent = `${me} to move`;
$('daily-them').textContent = them;
$('daily-san').textContent = `${last.san}??`;
$('daily-prize').textContent = t.win.split(':')[0]; // the part after a colon names the moves: that would give it away

function reveal() {
  done = true;
  $('daily-answer').hidden = false;
  $('daily-show').parentElement.hidden = true;
  $('daily-name').textContent = `The ${t.name}`;
  $('daily-moves').textContent = moves.map((m, i) => (i % 2 ? '' : `${i / 2 + 1}.`) + m + (i === t.slip ? '??' : '')).join(' ');
  $('daily-note').textContent = t.note;
  $('daily-link').href = `traps/${t.slug}.html`;
  window.track?.('daily-trap', t.slug);
}
// Your move: the right one is played on the board and the answer opens; a wrong one goes back.
function play(from, to) {
  sel = null;
  if (done) return draw();
  let m = null;
  try { m = new Chess(start).move({ from, to, promotion: 'q' }); } catch {}
  if (!m) return draw();
  if (m.san === answer.san) {
    const b = new Chess(start); b.move(m.san); last = m;
    drawBoard($('board'), b, { side: t.side, last: m, mark: { sq: m.to, kind: 'brilliant' } });
    $('daily-msg').innerHTML = `<b>${m.san}!</b> ${tries ? 'Found it.' : 'First try.'} That is the move.`;
    return reveal();
  }
  tries++;
  $('daily-msg').innerHTML = `<b>${m.san}</b> is not it. Look again: ${tries > 1 ? 'checks and captures first.' : 'what did the last move leave open?'}`;
  draw();
}
const mine = (sq) => !done && g.get(sq)?.color === t.side;
enableDrag($('board'), { canDrag: mine, onDrop: play });
$('board').addEventListener('click', (e) => {
  const sq = e.target.closest('.sq')?.dataset.sq;
  if (!sq || done) return;
  if (sel && sel !== sq && g.moves({ square: sel, verbose: true }).some((m) => m.to === sq)) return play(sel, sq);
  sel = mine(sq) && sel !== sq ? sq : null;
  draw();
});
$('daily-show').addEventListener('click', () => { reveal(); draw(new Chess(start), { arrows: [[answer.from, answer.to, 'var(--good)']] }); $('daily-msg').innerHTML = `The move was <b>${answer.san}</b> (the arrow).`; });
