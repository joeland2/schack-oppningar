// Trap of the day: the position right after the opponent's slip; the answer shows the punishing line.
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm';
import { drawBoard } from '../board.js';

const traps = JSON.parse(document.getElementById('daily-data').textContent);
const t = traps[Math.floor(Date.now() / 864e5) % traps.length], moves = t.moves.split(' ');
const $ = (id) => document.getElementById(id), me = t.side === 'w' ? 'White' : 'Black', them = t.side === 'w' ? 'Black' : 'White';
const g = new Chess();
let last = null;
for (const m of moves.slice(0, t.slip + 1)) last = g.move(m);
drawBoard($('board'), g, { side: t.side, last, mark: { sq: last.to, kind: 'blunder' } });
$('daily-lead').textContent = `${me} to move. ${them} just played ${last.san}?? Find the punishing move. The prize: ${t.win}.`;
$('daily-show').addEventListener('click', () => {
  $('daily-answer').hidden = false;
  $('daily-show').hidden = true;
  $('daily-name').textContent = `The ${t.name}`;
  $('daily-moves').textContent = moves.map((m, i) => (i % 2 ? '' : `${i / 2 + 1}.`) + m + (i === t.slip ? '??' : '')).join(' ');
  $('daily-note').textContent = t.note;
  $('daily-link').href = `traps/${t.slug}.html`;
  window.track?.('daily-trap', t.slug);
});
