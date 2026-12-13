// The traps index: a small board on each trap, the position right after the slip.
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm';
import { drawBoard } from '../board.js';

for (const el of document.querySelectorAll('.trap-mini')) {
  const g = new Chess();
  let last = null;
  for (const m of el.dataset.moves.split(' ')) last = g.move(m);
  drawBoard(el, g, { side: el.dataset.side, last, mark: { sq: last.to, kind: 'blunder' } });
}
