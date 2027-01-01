// Board drawing shared by every page. Squares are buttons with data-sq; pages handle clicks.
const FILES = 'abcdefgh';

// arrow: [from, to] draws a move arrow over the board, like the arrows on Lichess.
// mark: { sq, ok } puts a green tick (right move) or red cross (wrong move) on a square; { sq, kind }
// puts a move badge there instead (see GLYPH). dests overrides the selected piece's targets (premoves);
// pre marks a queued premove's squares.
// The kinds and icons of Chess.com's game review.
export const GLYPH = { brilliant: '!!', great: '!', best: '★', excellent: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H4v-9zM7 11l4-7c1.5 0 2.5 1 2 3l-1 3h5.5c1.2 0 2.1 1.1 1.8 2.3l-1.5 6c-.3 1-1.1 1.7-2.1 1.7H7"/></svg>', good: '✓', inaccuracy: '?!', mistake: '?', miss: '✕', blunder: '??' };
export const BOOK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6c3-1.5 5.5-1.5 8 0 2.5-1.5 5-1.5 8 0v12c-3-1.5-5.5-1.5-8 0-2.5-1.5-5-1.5-8 0zM12 6v12"/></svg>';
// arrows: several [from, to, colour] at once (e.g. every move you are offered).
export function drawBoard(el, game, { side = 'w', sel = null, last = null, hint = [], wrong = null, arrow = null, arrows = [], mark = null, dests = null, pre = [], zone = [] } = {}) {
  planAnim(el, game, side);
  const fen = game.fen();
  if (el._fen && el._fen !== fen) el._shapes = []; // as on Lichess, drawn shapes go once a move is played
  el._fen = fen;
  const targets = sel ? dests || game.moves({ square: sel, verbose: true }).map((m) => m.to) : [];
  const checked = game.inCheck?.() ? game.board().flat().find((p) => p?.type === 'k' && p.color === game.turn())?.square : null;
  let html = '';
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const sq = FILES[side === 'w' ? f : 7 - f] + (side === 'w' ? 8 - r : r + 1);
    const p = game.get(sq);
    const dark = (FILES.indexOf(sq[0]) + Number(sq[1])) % 2 === 1; // a1 is dark, h1 light
    const cls = ['sq', dark ? 'dark' : 'light'];
    if (sq === sel) cls.push('sel');
    if (last && (sq === last.from || sq === last.to)) cls.push('last');
    if (hint.includes(sq)) cls.push('hint');
    if (sq === wrong) cls.push('wrong');
    if (sq === checked) cls.push('check');
    if (pre.includes(sq)) cls.push('pre');
    if (zone.includes(sq)) {
      // A line where the red meets a free square, so the box their king is kept in stands out. Off the board counts as red.
      const fi = FILES.indexOf(sq[0]), rk = Number(sq[1]), up = side === 'w' ? 1 : -1;
      const free = (df, dr) => { const f = fi + df, r = rk + dr; return f >= 0 && f < 8 && r >= 1 && r <= 8 && !zone.includes(FILES[f] + r); };
      cls.push('zone', ...[[0, up, 'zt'], [0, -up, 'zb'], [-up, 0, 'zl'], [up, 0, 'zr']].filter(([df, dr]) => free(df, dr)).map((x) => x[2]));
    }
    if (targets.includes(sq)) cls.push(p ? 'cap' : 'dot');
    const fileLbl = r === 7 ? `<span class="lbl f">${sq[0]}</span>` : '';
    const rankLbl = f === 0 ? `<span class="lbl r">${sq[1]}</span>` : '';
    const fading = el._anim?.fadings.get(sq);
    const piece = (fading ? `<img class="pc fading" src="pieces/${fading}.svg" alt="">` : '')
      + (p ? `<img class="pc" src="pieces/${p.color}${p.type.toUpperCase()}.svg" alt="">` : '');
    const badge = mark && mark.sq === sq && mark.kind
      ? `<span class="mark k-${mark.kind}" title="${mark.kind}">${mark.kind === 'book' ? BOOK : GLYPH[mark.kind]}</span>`
      : mark && mark.sq === sq
      ? `<span class="mark ${mark.ok ? 'ok' : 'bad'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${mark.ok ? 'M5 12.5l4.5 4.5L19 7.5' : 'M7 7l10 10M17 7L7 17'}"/></svg></span>` : '';
    // Where the page has a field to type moves in (data-typed), the squares are for the mouse and touch
    // only, so tabbing reaches the field instead of 64 squares.
    html += `<button class="${cls.join(' ')}" data-sq="${sq}"${el.dataset.typed ? ' tabindex="-1"' : ''} aria-label="${sq}${p ? `, ${p.color === 'w' ? 'white' : 'black'} ${NAMES[p.type]}` : ''}${sq === checked ? ', in check' : ''}${sq === sel ? ', selected' : ''}">${piece}${badge}${fileLbl}${rankLbl}</button>`;
  }
  el.innerHTML = html + (arrow ? arrowSvg(arrow, side) : arrows.map((a) => arrowSvg(a, side)).join('')) + (el.classList.contains('mini') ? '' : '<svg class="shapes" viewBox="0 0 8 8" aria-hidden="true"></svg>');
  el._game = game;
  drawShapes(el);
  if (el._dragFrom) markDrag(el, el._dragFrom); // redrawn mid-drag (the opponent moved): the held piece stays picked up
  if (el._anim) stepAnim(el, performance.now());
}

const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
// ---------- Move animation, as on Lichess (chessground's anim.ts) ----------
// Each piece that appears on a square flies in from the nearest square that lost the same piece;
// a piece that disappears (a capture) stays half-faded on its square until the move lands.
const ANIM_MS = 170; // quick and calm, as on Chessreps (about 150-180 ms); Lichess uses 250
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (t) => (t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1);
const xyOf = (sq, side) => {
  const f = FILES.indexOf(sq[0]), r = 8 - Number(sq[1]);
  return side === 'w' ? [f, r] : [7 - f, 7 - r];
};

function planAnim(el, game, side) {
  const now = new Map();
  for (const row of game.board()) for (const p of row) if (p) now.set(p.square, p.color + p.type.toUpperCase());
  const before = el._pieces, sameSide = el._side === side, noAnim = el._noAnim;
  el._pieces = now; el._side = side; el._noAnim = false;
  if (!before || !sameSide || noAnim || REDUCE.matches) return;
  const missing = [], fresh = [];
  for (const sq of new Set([...before.keys(), ...now.keys()])) {
    if (before.get(sq) === now.get(sq)) continue;
    if (before.has(sq)) missing.push(sq);
    if (now.has(sq)) fresh.push(sq);
  }
  if (!missing.length && !fresh.length) return;
  const vectors = new Map(), used = new Set();
  for (const sq of fresh) {
    const [x, y] = xyOf(sq, side);
    const from = missing.filter((m) => before.get(m) === now.get(sq))
      .sort((a, b) => dist(xyOf(a, side), [x, y]) - dist(xyOf(b, side), [x, y]))[0];
    if (!from) continue;
    const [fx, fy] = xyOf(from, side);
    vectors.set(sq, [fx - x, fy - y]);
    used.add(from);
  }
  const fadings = new Map(missing.filter((m) => !used.has(m)).map((m) => [m, before.get(m)]));
  const running = !!el._anim;
  el._anim = { start: performance.now(), vectors, fadings };
  if (!running) requestAnimationFrame((t) => stepAnim(el, t, true));
}
const dist = ([a, b], [c, d]) => (a - c) ** 2 + (b - d) ** 2;

function stepAnim(el, t, loop = false) {
  const a = el._anim;
  if (!a) return;
  const rest = 1 - (t - a.start) / ANIM_MS;
  if (rest <= 0) {
    el._anim = null;
    el.querySelectorAll('.pc.fading').forEach((img) => img.remove());
    el.querySelectorAll('.sq.anim').forEach((b) => { b.classList.remove('anim'); b.querySelector('.pc:not(.fading)')?.style.removeProperty('transform'); });
    return;
  }
  const k = ease(rest);
  for (const [sq, [dx, dy]] of a.vectors) {
    const b = el.querySelector(`[data-sq="${sq}"]`);
    const img = b?.querySelector('.pc:not(.fading)');
    if (!img) continue;
    b.classList.add('anim');
    img.style.transform = `translate(${dx * k * 100}%, ${dy * k * 100}%)`;
  }
  if (loop) requestAnimationFrame((n) => stepAnim(el, n, true));
}

// ---------- Drawn arrows and circles, as on Lichess (chessground's draw.ts and svg.ts) ----------
// Right-click and drag draws an arrow, a right-click on one square a circle; drawing the same shape
// again removes it. Shift or Ctrl makes it red, Alt blue, both yellow. A left click clears them.
const BRUSH = { green: '#15781B', red: '#882020', blue: '#003088', yellow: '#e68f00' };
const brushOf = (e) => ['green', 'red', 'blue', 'yellow'][((e.shiftKey || e.ctrlKey) && e.button === 2 ? 1 : 0) + (e.altKey || e.metaKey ? 2 : 0)];

function squareAt(el, x, y) {
  const b = el.getBoundingClientRect();
  const c = Math.floor(((x - b.left) / b.width) * 8), r = Math.floor(((y - b.top) / b.height) * 8);
  if (c < 0 || c > 7 || r < 0 || r > 7) return null;
  return (el._side || 'w') === 'w' ? FILES[c] + (8 - r) : FILES[7 - c] + (r + 1);
}

// Arrows snap to squares a queen or knight could reach from the start, the closest to the pointer.
function snapped(el, orig, x, y) {
  if (!squareAt(el, x, y)) return null;
  const b = el.getBoundingClientRect(), side = el._side || 'w';
  const p = [((x - b.left) / b.width) * 8 - 0.5, ((y - b.top) / b.height) * 8 - 0.5];
  const [of, or] = [FILES.indexOf(orig[0]), Number(orig[1])];
  let best = null, bestD = Infinity;
  for (const f of FILES) for (let r = 1; r <= 8; r++) {
    const df = Math.abs(FILES.indexOf(f) - of), dr = Math.abs(r - or);
    if (!(df === 0 || dr === 0 || df === dr || df * dr === 2)) continue;
    const d = dist(xyOf(f + r, side), p);
    if (d < bestD) { bestD = d; best = f + r; }
  }
  return best;
}

let boards = 0; // arrowhead ids must be unique on the page, or a hidden board's markers get used
function shapeSvg(s, side, current, shapes, id) {
  const color = BRUSH[s.brush];
  const [x1, y1] = xyOf(s.orig, side).map((v) => v + 0.5);
  if (!s.dest) {
    return `<circle cx="${x1}" cy="${y1}" r="${0.5 - 2 / 64}" fill="none" stroke="${color}" stroke-width="${(current ? 3 : 4) / 64}" opacity="${current ? 0.9 : 1}"/>`;
  }
  const [x2, y2] = xyOf(s.dest, side).map((v) => v + 0.5);
  const shorten = !current && shapes.filter((o) => o.dest === s.dest).length > 1;
  const m = (shorten ? 20 : 10) / 64, a = Math.atan2(y2 - y1, x2 - x1);
  return `<line x1="${x1}" y1="${y1}" x2="${x2 - Math.cos(a) * m}" y2="${y2 - Math.sin(a) * m}" stroke="${color}" stroke-width="${(current ? 8.5 : 10) / 64}"
    stroke-linecap="round" marker-end="url(#ah${id}-${s.brush})" opacity="${current ? 0.9 : 1}"/>`;
}

function drawShapes(el) {
  const svg = el.querySelector('svg.shapes');
  if (!svg) return;
  const shapes = el._shapes || [], side = el._side || 'w', id = (el._id ??= ++boards);
  const markers = Object.entries(BRUSH).map(([k, c]) => `<marker id="ah${id}-${k}" orient="auto" overflow="visible" markerWidth="4" markerHeight="4" refX="2.05" refY="2"><path d="M0,0 V4 L3,2 Z" fill="${c}"/></marker>`).join('');
  svg.innerHTML = `<defs>${markers}</defs>` + shapes.map((s) => shapeSvg(s, side, false, shapes, id)).join('')
    + (el._drawing?.to ? shapeSvg({ ...el._drawing, dest: el._drawing.to === el._drawing.orig ? undefined : el._drawing.to }, side, true, shapes, id) : '');
}

export function clearShapes(el) {
  if (!el._shapes?.length) return;
  el._shapes = [];
  drawShapes(el);
}

// Board coordinates run 0–8 across and down, so a square's centre is at (file + 0.5, row + 0.5).
function arrowSvg([from, to, colour], side) {
  const xy = (sq) => {
    const f = FILES.indexOf(sq[0]), r = 8 - Number(sq[1]);
    return side === 'w' ? [f + 0.5, r + 0.5] : [7.5 - f, 7.5 - r];
  };
  const [x1, y1] = xy(from), [x2, y2] = xy(to);
  const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const tip = [x2 - ux * 0.08, y2 - uy * 0.08], base = [tip[0] - ux * 0.42, tip[1] - uy * 0.42];
  const wing = (k) => `${base[0] - uy * k},${base[1] + ux * k}`;
  return `<svg class="arrow" viewBox="0 0 8 8" aria-hidden="true"${colour ? ` style="--arrow:${colour}"` : ''}>
    <line x1="${x1}" y1="${y1}" x2="${base[0]}" y2="${base[1]}" />
    <polygon points="${tip[0]},${tip[1]} ${wing(0.24)} ${wing(-0.24)}" />
  </svg>`;
}

// Drag and drop on top of click-click moves. canDrag(square) says whether a piece may be picked up;
// onDrop(from, to) makes the move. The board may be redrawn at any time, so listeners sit on the board element.
// Like Lichess: the picked-up piece's square and its moves are marked while you drag.
function markDrag(el, from) {
  const sq = el.querySelector(`[data-sq="${from}"]`), img = sq?.querySelector('img.pc:not(.fading)');
  if (img?.getAttribute('src') !== el._dragSrc) return; // the held piece was taken
  img.classList.add('dragging');
  sq.classList.add('sel');
  for (const m of (el._destsFor ? el._destsFor(from) : el._game?.moves({ square: from, verbose: true })) || []) el.querySelector(`[data-sq="${m.to}"]`)?.classList.add(m.captured ? 'cap' : 'dot');
}
export function enableDrag(el, { canDrag, onDrop }) {
  let from = null, ghost = null, start = null, moved = false, skipClick = false;
  const place = (e) => {
    const size = ghost.offsetWidth;
    ghost.style.left = `${e.clientX - size / 2}px`;
    ghost.style.top = `${e.clientY - size / 2}px`;
  };
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('pointerdown', (e) => {
    if (e.button === 2 || (e.button === 0 && e.shiftKey)) {
      const orig = squareAt(el, e.clientX, e.clientY);
      if (!orig) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el._drawing = { orig, to: orig, brush: brushOf(e) };
      drawShapes(el);
      return;
    }
    const b = e.target.closest('.sq');
    if (e.button === 0 && !(b?.querySelector('img.pc') && canDrag(b.dataset.sq))) clearShapes(el); // Lichess keeps them when you pick up your own piece
    const img = b?.querySelector('img.pc:not(.fading)');
    if (e.button > 0 || !img || !canDrag(b.dataset.sq)) return;
    from = b.dataset.sq; start = [e.clientX, e.clientY]; moved = false;
    ghost = img.cloneNode();
    ghost.className = 'drag-ghost';
    ghost.style.width = ghost.style.height = `${b.getBoundingClientRect().width}px`;
  });
  el.addEventListener('pointermove', (e) => {
    if (el._drawing) {
      const to = snapped(el, el._drawing.orig, e.clientX, e.clientY);
      if (to !== el._drawing.to) { el._drawing.to = to; drawShapes(el); }
      return;
    }
    if (!from) return;
    if (!moved && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 3) {
      moved = true;
      el.setPointerCapture(e.pointerId); // only once dragging: capturing earlier would steal plain clicks
      document.body.append(ghost);
      el._dragFrom = from; el._dragSrc = ghost.getAttribute('src');
      markDrag(el, from);
    }
    if (moved) place(e);
  });
  const end = (e) => {
    if (el._drawing) {
      const d = el._drawing;
      el._drawing = null;
      skipClick = e.button === 0; // a shift-click draws; it must not also select a square
      if (d.to && e.type !== 'pointercancel') {
        const shape = { orig: d.orig, dest: d.to === d.orig ? undefined : d.to, brush: d.brush };
        const shapes = el._shapes || [];
        const same = shapes.find((s) => s.orig === shape.orig && s.dest === shape.dest);
        el._shapes = shapes.filter((s) => s !== same);
        if (!same || same.brush !== shape.brush) el._shapes.push(shape);
      }
      drawShapes(el);
      return;
    }
    if (!from) return;
    const was = from;
    from = el._dragFrom = null;
    ghost.remove();
    el.querySelector('.dragging')?.classList.remove('dragging');
    if (!moved || e.type === 'pointercancel') return;
    skipClick = true; // a drag ends with a click on the board; it must not also select a square
    const to = squareAt(el, e.clientX, e.clientY);
    el._noAnim = true; // a dropped piece is already where it lands, so the move is not animated
    if (to && to !== was) onDrop(was, to);
    if (el._noAnim) { el._noAnim = false; el.querySelectorAll('.sq.sel, .sq.dot, .sq.cap').forEach((s) => s.classList.remove('sel', 'dot', 'cap')); }
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('click', (e) => { if (skipClick) { skipClick = false; e.stopImmediatePropagation(); } }, true);
}

// A move in plain words, e.g. "knight to f3 (Nf3)", from a chess.js move object.
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export function moveWords(m) {
  if (m.flags.includes('k')) return `castling kingside (${m.san})`;
  if (m.flags.includes('q')) return `castling queenside (${m.san})`;
  const promo = m.promotion ? `, making a ${NAME[m.promotion]}` : '';
  if (m.captured) return `the ${NAME[m.piece]} taking the ${NAME[m.captured]} on ${m.to}${promo} (${m.san})`;
  return `${NAME[m.piece]} to ${m.to}${promo} (${m.san})`;
}
// The same as an instruction: "Play knight to f3 (Nf3)", "Take the bishop on c4 with the knight (Nxc4)".
export function instruction(m) {
  if (m.flags.includes('k') || m.flags.includes('q')) return `Castle ${m.flags.includes('k') ? 'kingside' : 'queenside'} (${m.san})`;
  const promo = m.promotion ? ` and make a ${NAME[m.promotion]}` : '';
  if (m.captured) return `Take the ${NAME[m.captured]} on ${m.to} with the ${NAME[m.piece]}${promo} (${m.san})`;
  return `Play ${NAME[m.piece]} to ${m.to}${promo} (${m.san})`;
}

export function shake(el) {
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
}

// A star just earned (green in Learn, gold in Practice, diamond in Time): shown big in the middle of the
// screen, then it flies into `to` (hidden there until it lands). With reduced motion it only fades in and out.
const STAR_WORD = { green: 'Green star', gold: 'Gold star', diamond: 'Diamond star' };
const STAR_PATH = '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>';
export function flyStar(to, kind) {
  if (!to) return Promise.resolve();
  if (!to.closest('details:not([open])')) to.scrollIntoView({ block: 'nearest' }); // a folded list (a phone) stays put
  const r = to.getBoundingClientRect(), size = Math.min(240, innerWidth * .55), cx = innerWidth / 2, cy = innerHeight / 2;
  const seen = r.width > 0 && r.bottom > 0 && r.top < innerHeight;
  const big = document.createElement('div');
  big.className = `star-fly ${kind}`;
  big.innerHTML = `<svg class="line-star ${kind}" viewBox="0 0 24 24" aria-hidden="true">${STAR_PATH}</svg><b>${STAR_WORD[kind]}</b><i class="star-fly-glow"></i>`;
  big.style.cssText = `left:${cx - size / 2}px;top:${cy - size / 2}px;width:${size}px`;
  document.body.append(big);
  to.style.visibility = 'hidden';
  const end = seen ? `translate(${r.left + r.width / 2 - cx}px, ${r.top + r.height / 2 - cy}px) scale(${r.width / size})` : 'translateY(-40px) scale(.6)';
  // Reduced motion: the star still shows, only fading in and out where it stands.
  if (REDUCE.matches) return big.animate([{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: 1600, fill: 'forwards' }).finished.then(() => { big.remove(); to.style.visibility = ''; });
  for (const el of big.querySelectorAll('b, i')) el.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .5 }, { opacity: 0, offset: .6 }, { opacity: 0 }], { duration: 1800, fill: 'forwards' });
  return big.animate([
    { transform: 'scale(.2) rotate(-40deg)', opacity: 0, easing: 'cubic-bezier(.2,.9,.3,1.3)' },
    { transform: 'scale(1) rotate(0)', opacity: 1, offset: .25 },
    { transform: 'scale(1) rotate(0)', opacity: 1, offset: .55, easing: 'cubic-bezier(.5,0,.2,1)' },
    { transform: end, opacity: seen ? 1 : 0 }], { duration: 1800, fill: 'forwards' }).finished.then(() => {
    big.remove(); to.style.visibility = '';
    to.animate([{ transform: 'scale(2)' }, { transform: 'scale(1)' }], { duration: 350, easing: 'cubic-bezier(.2,.9,.3,1.3)' });
  });
}
