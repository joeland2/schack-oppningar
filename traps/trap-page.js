// A trap page's board: step through the moves with the buttons, the move list or the arrow keys; Play runs them.
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm';
import { drawBoard, enableDrag } from '../board.js';

const el = document.getElementById('board'), moves = el.dataset.moves.split(' '), slip = Number(el.dataset.slip), side = el.dataset.side;
const list = [...document.querySelectorAll('.trap-moves button')];
let ply = 0, timer = null;

function show(n) {
  ply = Math.max(0, Math.min(moves.length, n));
  const g = new Chess();
  let last = null;
  for (const m of moves.slice(0, ply)) last = g.move(m);
  drawBoard(el, g, { side, last, mark: last && ply === slip + 1 ? { sq: last.to, kind: 'blunder' } : null });
  list.forEach((b, i) => b.classList.toggle('now', i === ply - 1));
}
function stop() { clearInterval(timer); timer = null; document.querySelector('[data-go="play"]').textContent = 'Play'; }
function play() {
  if (timer) return stop();
  if (ply >= moves.length) show(0);
  document.querySelector('[data-go="play"]').textContent = 'Pause';
  timer = setInterval(() => (ply >= moves.length ? stop() : show(ply + 1)), 900);
}
document.querySelector('.trap-ctl').addEventListener('click', (e) => {
  const go = e.target.closest('button')?.dataset.go;
  if (!go) return;
  if (go === 'play') return play();
  stop();
  show(go === 'start' ? 0 : go === 'end' ? moves.length : ply + Number(go));
});
list.forEach((b) => b.addEventListener('click', () => { stop(); show(Number(b.dataset.ply)); }));
addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') { stop(); show(ply - 1); }
  if (e.key === 'ArrowRight') { stop(); show(ply + 1); }
});
show(slip); // the position before the slip: the moment that matters

// Share: the phone's share sheet, or the link copied. Each share is a link back, so the page spreads itself.
const cta = document.querySelector('.trap-cta');
if (cta) {
  const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'ghost trap-share', textContent: 'Share this page' });
  btn.addEventListener('click', async () => {
    const url = location.origin + location.pathname.replace(/\.html$/, ''), title = document.querySelector('h1')?.textContent || document.title;
    window.track?.('share', location.pathname);
    try {
      if (navigator.share) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      btn.textContent = 'Link copied';
    } catch (e) { if (e?.name !== 'AbortError') btn.textContent = url; } // AbortError: the share sheet was closed
  });
  cta.append(btn);
}

// Play it yourself: you make your side's moves of the trap on the board (drag, or click the piece and
// then its square), the other side answers by itself, and the last move, the punishment, is yours.
const tryBtn = document.getElementById('trap-try'), msg = document.getElementById('trap-try-msg');
let trying = false, sel = null;
const say = (html) => { msg.hidden = false; msg.innerHTML = html; };
const mine = (i) => (i % 2 === 0 ? 'w' : 'b') === side; // ply i (0-based) is White's when even
function at() { const g = new Chess(); for (const m of moves.slice(0, ply)) g.move(m); return g; }
function drawTry() {
  const g = at();
  let last = null;
  if (ply) { const h = new Chess(); moves.slice(0, ply).forEach((m) => (last = h.move(m))); }
  drawBoard(el, g, { side, last, sel, mark: last && ply === slip + 1 ? { sq: last.to, kind: 'blunder' } : last && ply === moves.length ? { sq: last.to, kind: 'brilliant' } : null });
  list.forEach((b, i) => b.classList.toggle('now', i === ply - 1));
}
function theirTurn() {
  if (!trying) return;
  if (ply >= moves.length) {
    trying = false; el.classList.add('mini');
    say(`<b>Trap sprung.</b> That is the ${document.querySelector('h1').textContent}. Play it again, or practise the opening below.`);
    tryBtn.textContent = 'Play it again';
    return window.track?.('trap-try', location.pathname);
  }
  if (mine(ply)) return say(ply > slip ? `${side === 'w' ? 'Black' : 'White'} just played ${moves[slip]}?? Now punish it.` : 'Your move.');
  say(ply === slip ? 'Their move…' : 'Their move…');
  setTimeout(() => { if (!trying) return; ply++; drawTry(); theirTurn(); }, 600);
}
function attempt(from, to) {
  sel = null;
  if (!trying || !mine(ply)) return drawTry();
  let m = null;
  try { m = at().move({ from, to, promotion: 'q' }); } catch {}
  if (!m) return drawTry();
  if (m.san !== moves[ply].replace(/[?!]+$/, '')) {
    const want = at().move(moves[ply]);
    say(`Not ${m.san} here. In this trap it is the ${{ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }[want.piece]} that moves${ply > slip ? ': which move wins the most?' : ` from ${want.from}.`}`);
    return drawTry();
  }
  ply++; drawTry(); theirTurn();
}
tryBtn.addEventListener('click', () => {
  stop(); trying = true; sel = null; ply = 0; el.classList.remove('mini');
  tryBtn.textContent = 'Start over';
  drawTry(); theirTurn();
});
enableDrag(el, { canDrag: (sq) => trying && mine(ply) && at().get(sq)?.color === side, onDrop: attempt });
el.addEventListener('click', (e) => {
  const sq = e.target.closest('.sq')?.dataset.sq;
  if (!trying || !sq || !mine(ply)) return;
  const g = at();
  if (sel && sel !== sq && g.moves({ square: sel, verbose: true }).some((m) => m.to === sq)) return attempt(sel, sq);
  sel = g.get(sq)?.color === side && sel !== sq ? sq : null;
  drawTry();
});
// The step buttons and the move list leave play mode.
const leave = () => { if (trying) { trying = false; el.classList.add('mini'); msg.hidden = true; tryBtn.textContent = `Play it yourself`; } };
document.querySelector('.trap-ctl').addEventListener('click', leave, true);
list.forEach((b) => b.addEventListener('click', leave, true));
