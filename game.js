// One game, replayed here: the board with every move, how the advantage swung, the moves that
// decided it (yours and your opponent's mistakes, with the better move), and a short read of what
// went well and what went badly. The game comes from the games kept for the profile, or straight
// from Lichess. A game without analysis can be analysed here with Stockfish in a few seconds.
import { THEMES, themeOf } from './mistakes.js?v=20261217085113';
import { banner, confetti } from './celebrate.js?v=20261217085113';
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm';
import { drawBoard, enableDrag, GLYPH } from './board.js?v=20261217085113';
import { account, lichessAuth } from './lichess.js?v=20261217085113';
import { isCC, nick, ccGameUrl } from './chesscom.js?v=20261217085113';
import { gamesReady, storedGames, keepGame, engineEval, applyEvals, winPct, profileFromRaw, skillsOf, fineSkillsOf } from './profile.js?v=20261217085113';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const q = new URLSearchParams(location.search), name = q.get('u') || '', id = q.get('id') || '';
// Your own game speaks to you; anyone else's names the player.
const isMe = account()?.name?.toLowerCase() === name.toLowerCase(), who1 = esc(nick(name));
const P = isMe ? { You: 'You', you: 'you', your: 'your', Your: 'Your', were: 'were', they: 'you', their: 'your' } : { You: who1, you: who1, your: `${who1}'s`, Your: `${who1}'s`, were: 'was', they: 'they', their: 'their' };
const oppName = (cap) => (isMe ? `${cap ? 'Your' : 'your'} opponent` : esc(nick(g.players[side === 'white' ? 'black' : 'white'].user?.id || '') || `${cap ? 'Their' : 'their'} opponent`));
const RED = 'var(--bad)', GREEN = 'var(--good)';
const GLYPHS = { Inaccuracy: '?!', Mistake: '?', Blunder: '??', Miss: '✕' };
const HOW = { mate: 'by mate', resign: 'by resignation', outoftime: 'on time', timeout: 'on time', draw: 'by agreement', stalemate: 'by stalemate', insufficientMaterialClaim: 'by insufficient material', repetition: 'by repetition' };

let g = null, moves = [], fens = [], side = 'white', idx = 0, flip = false, focus = null, showBest = false;

async function load() {
  await gamesReady;
  g = [name, ...['bullet', 'blitz', 'rapid', 'classical'].map((sp) => `${name}~${sp}`)].map((k) => (storedGames(k) || []).find((x) => x.id === id)).find(Boolean); // the player's games, or a time control's own
  if (!g) {
    $('#profile-msg').textContent = 'Fetching the game from Lichess…';
    const res = await fetch(`https://lichess.org/game/export/${encodeURIComponent(id)}?` + new URLSearchParams({ evals: 'true', clocks: 'true', opening: 'true', accuracy: 'true' }),
      { headers: { Accept: 'application/json', ...lichessAuth() } });
    if (!res.ok) throw new Error(`Lichess has no game ${id}.`);
    g = await res.json();
    $('#profile-msg').textContent = '';
  }
  side = g.players.white.user?.id === name.toLowerCase() ? 'white' : g.players.black.user?.id === name.toLowerCase() ? 'black' : 'white';
  const c = new Chess();
  fens = [c.fen()];
  moves = [];
  for (const san of (g.moves || '').split(' ').filter(Boolean)) {
    let m;
    try { m = c.move(san); } catch { break; }
    moves.push(m);
    fens.push(c.fen());
  }
  idx = moves.length;
}

// ---------- Reading the analysis ----------
const pov = () => (side === 'white' ? 1 : -1);
const cpAt = (i) => { const a = g.analysis?.[i]; return a ? (a.mate !== undefined ? Math.sign(a.mate) * 1000 : Math.max(-1000, Math.min(1000, a.eval ?? 0))) : null; };
const chanceAt = (i) => (i < 0 ? 50 : winPct((cpAt(i) ?? 0) * pov())); // your winning chances after move i
const mine = (i) => (i % 2 === 0) === (side === 'white');
const moveNo = (i) => `${Math.floor(i / 2) + 1}${i % 2 ? '…' : '.'}`;
// Lichess writes castling as king takes rook; the board wants the king's square.
function bestMove(i) {
  let uci = g.analysis?.[i]?.best;
  if (!uci) return null;
  const castle = { e1h1: 'e1g1', e1a1: 'e1c1', e8h8: 'e8g8', e8a8: 'e8c8' }[uci.slice(0, 4)];
  const before = new Chess(fens[i]);
  if (castle && before.get(uci.slice(0, 2))?.type === 'k') uci = castle;
  try { return before.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch { return null; }
}
// A move named in the words: a click shows it on the board, the move played in red, the better one in green.
const mv = (i, label = `${moveNo(i)}${moves[i].san}`) => `<button type="button" class="gm-mlink" data-moment="${i}">${label}</button>`;
// A move in words, for the summary: "took the queen on d1 with the bishop", "castled kingside".
const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
// now: the plain form, for "better was to take the knight on e5".
function act(m, now) {
  if (!m) return '';
  const [take, move, castle, make] = now ? ['take', 'move', 'castle', 'make'] : ['took', 'moved', 'castled', 'made'];
  let t = m.flags.includes('k') ? `${castle} kingside` : m.flags.includes('q') ? `${castle} queenside`
    : m.captured ? `${take} the ${PIECE[m.captured]} on ${m.to} with ${m.piece === 'p' ? 'a pawn' : `the ${PIECE[m.piece]}`}`
    : `${move} the ${PIECE[m.piece]} to ${m.to}`;
  if (m.promotion) t += ` and ${make} a new ${PIECE[m.promotion]}`;
  return t + (m.san.endsWith('#') ? ', checkmate' : m.san.endsWith('+') ? ' with check' : '');
}
console.assert(act({ flags: 'c', captured: 'q', to: 'd1', piece: 'b', san: 'Bxd1' }) === 'took the queen on d1 with the bishop' && act({ flags: 'k', san: 'O-O' }, true) === 'castle kingside', 'move in words');
const num = (i) => Math.floor(i / 2) + 1;
const whoDid = (i, cap) => (mine(i) ? (cap ? P.You : P.you) : oppName(cap));
// The move as words you can click: the board shows it, with the better move in green.
const say = (i, m = moves[i], now) => `<a href="#board" class="gm-mlink" data-moment="${i}" title="${moveNo(i)}${m.san}">${act(m, now)}</a>`;
// What a slip let happen: the reply that took something or mated, or the piece it left unprotected.
function whatHappened(i) {
  const k = i + 1, r = moves[k];
  if (r && (r.captured || r.san.includes('#')) && !g.analysis[k]?.judgment) return `, and ${whoDid(k)} answered right away and ${act(r)}`;
  const m = moves[i], b = new Chess(fens[i + 1]);
  if (!'pk'.includes(m.piece) && b.attackers(m.to, m.color === 'w' ? 'b' : 'w').length && !b.isAttacked(m.to, m.color)) return `, which left the ${PIECE[m.piece]} on ${m.to} unprotected`;
  return '';
}
// One slip told as a sentence: on move 9 you moved the queen to h5, which left it unprotected. Better was to castle kingside.
const tell = (x) => `on move ${num(x.i)} ${whoDid(x.i)} ${say(x.i)}`; // short: what happened next and the better move are in the turning points
// The moves that decided the game: every mistake and blunder, by either side.
function moments() {
  if (!g.analysis) return [];
  return moves.flatMap((m, i) => {
    const j = g.analysis[i]?.judgment?.name;
    if (j !== 'Mistake' && j !== 'Blunder') return [];
    const before = chanceAt(i - 1), after = chanceAt(i);
    return [{ i, j, m, best: bestMove(i), mine: mine(i), swing: Math.round(mine(i) ? before - after : after - before) }];
  });
}
// Your answer to your opponent's mistake: punished when it gave nothing back (no inaccuracy or worse).
function answer(x) {
  const k = x.i + 1;
  if (x.mine || k >= moves.length) return '';
  const best = bestMove(k);
  return g.analysis[k]?.judgment
    ? `<span class="pf-bad">${P.You} missed ${best ? mv(k, best.san) : 'it'}.</span>`
    : `<span class="pf-good">${P.You} punished it with <button type="button" class="gm-mlink" data-i="${k}">${moves[k].san}</button>.</span>`; // a good move: shown as played, not in red
}
// The line under a slip in the move list: what was better and what it cost.
const noteOf = (x) => `${mv(x.i)}: ${x.best ? `${mv(x.i, x.best.san)} was better, ` : ''}${x.mine ? `cost ${P.you}` : `gave ${P.you}`} ${x.swing}%. ${answer(x)}`;

// What went well and what went badly, read from the result and the analysis.
function story() {
  const me = side, them = me === 'white' ? 'black' : 'white';
  const won = g.winner === me, lost = g.winner && g.winner !== me;
  const how = HOW[g.status] || g.status;
  const n = Math.ceil(moves.length / 2);
  const head = `${won ? `${P.You} won` : lost ? `${P.You} lost` : 'A draw'} ${how} in ${n} moves`;
  const good = [], bad = [];
  if (!g.analysis) return { head, good, bad, acc: null };
  const myA = g.players[me].analysis || {}, theirA = g.players[them].analysis || {};
  const after12 = moves.length > 23 ? (cpAt(23) ?? 0) * pov() : null;
  if (after12 !== null) {
    if (after12 >= 100) good.push(`${P.You} came out of the opening better (${(after12 / 100).toFixed(1)} pawns up after move 12).`);
    else if (after12 <= -100) bad.push(`${P.You} came out of the opening worse (${(-after12 / 100).toFixed(1)} pawns down after move 12)${isMe ? ': look at the opening again' : ''}.`);
    else good.push('The opening went fine: about equal after move 12.');
  }
  const chances = moves.map((_, i) => chanceAt(i));
  const best = Math.max(...chances), worst = Math.min(...chances);
  if (best >= 85 && !won) bad.push(`${P.You} had a winning position (${Math.round(best)}% winning chances) but did not win it.`);
  if (best >= 85 && won) good.push(`${P.You} got a winning position and converted it.`);
  if (worst <= 15 && !lost) good.push(`${P.You} ${P.were} lost (${Math.round(worst)}%) and still ${won ? 'won' : 'saved a draw'}: good fighting.`);
  if (!myA.blunder) good.push(`No blunders from ${P.you}.`);
  else bad.push(`${myA.blunder} blunder${myA.blunder > 1 ? 's' : ''} from ${P.you}${myA.mistake ? ` and ${myA.mistake} mistake${myA.mistake > 1 ? 's' : ''}` : ''}: ${moments().filter((x) => x.mine).map(tell).join('. Then ').replace(/^o/, 'O')}.`);
  const theirBlunders = moments().filter((x) => !x.mine && x.j === 'Blunder');
  if (theirBlunders.length) {
    const punished = theirBlunders.filter((x) => !moments().some((y) => y.mine && y.i === x.i + 1));
    if (punished.length === theirBlunders.length) good.push(`${oppName(true)} blundered ${theirBlunders.length === 1 ? 'once' : `${theirBlunders.length} times`}: ${theirBlunders.map(tell).join('. Then ')}. ${P.You} made them pay.`);
    else bad.push(`${oppName(true)} blundered: ${theirBlunders.filter((x) => !punished.includes(x)).map(tell).join('. Then ')}. ${P.You} missed the chance on the next move.`);
  }
  if (lost && /outoftime|timeout/.test(g.status)) bad.push(isMe ? 'You lost on time: play the opening faster to keep time for the hard moments.' : `${P.You} lost on time.`);
  return { head, good, bad, acc: myA.accuracy != null ? [myA.accuracy, theirA.accuracy] : null };
}

// ---------- Early access: summary, turning points, the move count ----------
const VALUE_OF = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
// A sacrifice, as in the trainer: the moved piece can be taken by something cheaper, or taken for nothing.
function leavesPieceHanging(b, m) {
  if ('pk'.includes(m.piece) || VALUE_OF[m.piece] <= (VALUE_OF[m.captured] || 0)) return false;
  const them = m.color === 'w' ? 'b' : 'w', at = b.attackers(m.to, them);
  if (!at.length) return false;
  return Math.min(...at.map((sq) => VALUE_OF[b.get(sq).type])) < VALUE_OF[m.piece] || !b.isAttacked(m.to, m.color);
}
// The mover's winning chances before and after move i, and what the move cost them.
const moverChance = (i, k) => (mine(i) ? chanceAt(k) : 100 - chanceAt(k));
const lossAt = (i) => moverChance(i, i - 1) - moverChance(i, i);
// Brilliant: a sacrifice that is (near) the best move and leaves the mover not worse, when the game was
// not already won. Great: the answer that punishes a mistake or blunder without giving anything back.
function praiseOf(i) {
  if (!g.analysis?.[i] || g.analysis[i].judgment) return null;
  if (lossAt(i) <= 2 && moverChance(i, i) >= 45 && moverChance(i, i - 1) <= 92 && leavesPieceHanging(new Chess(fens[i + 1]), moves[i])) return 'Brilliant';
  const prev = g.analysis[i - 1]?.judgment?.name;
  return (prev === 'Mistake' || prev === 'Blunder') && lossAt(i) <= 2 ? 'Great' : null;
}
const PRAISE = { Brilliant: '!!', Great: '!' };
// The move's kind as in Chess.com's review: Lichess's slip, except that a slip right after the opponent's
// mistake or blunder is a Miss (the chance was there and went), or the praise.
function kindName(i) {
  const j = g.analysis?.[i]?.judgment?.name, prev = g.analysis?.[i - 1]?.judgment?.name;
  if (j && j !== 'Blunder' && (prev === 'Mistake' || prev === 'Blunder')) return 'Miss';
  return j || praiseOf(i);
}
const KINDS = [['Brilliant', '!!'], ['Great', '!'], ['Inaccuracy', '?!'], ['Mistake', '?'], ['Miss', '✕'], ['Blunder', '??']];
function tally() {
  const t = { me: {}, them: {} };
  moves.forEach((_, i) => { const k = kindName(i); if (k) { const s = t[mine(i) ? 'me' : 'them']; s[k] = (s[k] || 0) + 1; } });
  return t;
}
// The moves where the game swung most (20% or more), up to four, in the order they came.
function turningPoints() {
  return moves.map((_, i) => ({ i, from: chanceAt(i - 1), to: chanceAt(i) }))
    .filter((x) => g.analysis[x.i] && (!x.i || g.analysis[x.i - 1]) && Math.abs(x.to - x.from) >= 20) // the last move often has no eval
    .sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from)).slice(0, 4)
    .sort((a, b) => a.i - b.i);
}
// The game in a few sentences: the opening, the high and low points, how often the lead changed, the end.
function summary(s) {
  const ch = moves.map((_, i) => (g.analysis[i] ? chanceAt(i) : null)), opp = oppName(true), had = ch.filter((c) => c !== null);
  const top = Math.max(...had), low = Math.min(...had);
  let swaps = 0, lead = 0;
  had.forEach((c) => { const now = c >= 60 ? 1 : c <= 40 ? -1 : 0; if (now && lead && now !== lead) swaps++; if (now) lead = now; });
  const after12 = ch[23] ?? null;
  const out = [];
  if (after12 !== null) out.push(`${g.opening?.name ? `In the ${esc(g.opening.name.split(':')[0])}, ` : ''}${after12 >= 60 ? `${P.you} came out of the opening on top` : after12 <= 40 ? `${opp} came out of the opening on top` : 'the opening was about equal'}.`.replace(/^./, (c) => c.toUpperCase()));
  out.push(swaps ? `The lead changed hands ${swaps === 1 ? 'once' : `${swaps} times`}.` : top >= 60 && low > 40 ? `${P.You} never let the lead go.` : low <= 40 && top < 60 ? `${opp} kept the upper hand throughout.` : 'Neither side ever got a clear lead.');
  out.push(`${s.head}.`);
  return out.join(' ');
}
// Tips for next time: what kind of slips these were (the same kinds as Find my mistakes) and how the game went,
// as general advice, never the exact move. Up to three, the most common kind first.
function tips(s) {
  const out = [], my = moments().filter((x) => x.mine);
  const sign = (i) => (mine(i) ? 1 : -1) * pov(); // the mover's side, as a sign on White's numbers
  const kinds = {}, at = {};
  // The moves a tip is about, as buttons: a click shows the position just before, so you can look for yourself.
  const go = (is) => ` <span class="gm-tip-at">${is.map((i) => `<button type="button" class="gm-tip-go" data-at="${i}">move ${num(i)}</button>`).join('')}</span>`;
  for (const x of my) {
    const a = g.analysis[x.i], b = g.analysis[x.i - 1];
    const k = themeOf(new Chess(fens[x.i]), moves[x.i].san, x.best, { mate: b?.mate !== undefined && b.mate * sign(x.i) > 0 ? 1 : null }, { mate: a?.mate !== undefined && a.mate * sign(x.i) < 0 ? 1 : null }, x.i);
    kinds[k] = (kinds[k] || 0) + 1; (at[k] ??= []).push(x.i);
  }
  for (const [k, n] of Object.entries(kinds).sort((p, q) => q[1] - p[1])) out.push(`<b>${THEMES[k].title}${n > 1 ? ` (${n} times)` : ''}.</b> ${THEMES[k].tip}${go(at[k])}`);
  const ch = moves.map((_, i) => (g.analysis[i] ? chanceAt(i) : -1)), top = Math.max(...ch);
  if (top >= 85 && g.winner !== side) out.push(`<b>A win slipped away.</b> When you are clearly ahead, trade pieces, keep your king safe and take no risks: simple moves win.${go([ch.indexOf(top) + 1].filter((i) => i < moves.length))}`);
  const gifts = moments().filter((x) => !x.mine && x.j === 'Blunder' && g.analysis[x.i + 1]?.judgment).map((x) => x.i + 1);
  if (gifts.length) out.push(`<b>A gift was missed.</b> After every move of your opponent's, look at checks and captures first: their slips are your chances.${go(gifts)}`);
  if (g.winner && g.winner !== side && /outoftime|timeout/.test(g.status)) out.push(`<b>The clock decided it.</b> Play the opening moves you know quickly and save your time for the hard positions.`);
  if (!out.length) out.push(`<b>A clean game.</b> No real slips: keep checking your opponent's threats before every move, as you did here.`);
  return out.slice(0, 3);
}
function recap(s) {
  const t = tally(), tp = turningPoints();
  // The moves by kind as a small grid: the glyphs on top, a row each for you and your opponent, empty ones faint.
  const cells = (who, c) => `<span class="gm-kinds-who">${who}</span>${KINDS.map(([k]) => `<span class="gm-kind j-${k}${c[k] ? '' : ' none'}">${c[k] || 0}</span>`).join('')}`;
  const card = (x, n) => {
    const j = g.analysis[x.i]?.judgment?.name, best = j && bestMove(x.i), up = x.to > x.from;
    return `<li class="gm-tp"><span class="gm-tp-n">${n + 1}</span><div><p class="gm-tp-head">${mv(x.i)}${GLYPHS[j] || ''} <span class="gm-tp-ch ${up ? 'up' : 'down'}">${Math.round(x.from)}% → ${Math.round(x.to)}%</span></p>
      <p>${whoDid(x.i, true)} ${say(x.i)}${j ? whatHappened(x.i) : ''}.${best ? ` <span class="gm-tp-best">Better: ${say(x.i, best, true)}.</span>` : ''}</p></div></li>`;
  };
  return `<section class="gm-story gm-recap"><p class="gm-sum">${summary(s)}</p>
    <div class="gm-kinds" role="table" aria-label="Moves by kind"><span></span>${KINDS.map(([k, glyph]) => `<span class="gm-kind-h j-${k}" title="${k}">${glyph}<small>${{ Brilliant: 'Brill.', Inaccuracy: 'Inacc.', Mistake: 'Mist.', Blunder: 'Blun.' }[k] || k}</small></span>`).join('')}${cells(isMe ? 'You' : who1, t.me)}${cells(isMe ? 'Opponent' : 'Other', t.them)}</div>
    ${tp.length ? `<h2>Turning points</h2><ol class="gm-tps">${tp.map(card).join('')}</ol>` : ''}
    ${isMe ? `<h2>Tips for next game</h2><ul class="gm-tips">${tips(s).map((t) => `<li>${t}</li>`).join('')}</ul>` : ''}</section>`;
}

// ---------- Drawing ----------
// The badge on the moved piece, as in the trainer: blunder, mistake, inaccuracy from the analysis,
// best when it was the engine's own move, good otherwise; none without analysis.
function kindOf(i) {
  const j = kindName(i);
  if (j) return j.toLowerCase();
  if (!g.analysis?.[i]) return null;
  const b = i > 0 ? g.analysis[i]?.best : null, m = moves[i];
  if (b && b.slice(0, 4) === m.from + m.to) return 'best';
  // shortcut: Lichess has the best move only at slips, so elsewhere the chances lost stand in for it
  const loss = lossAt(i);
  return loss <= 1 ? 'best' : loss <= 3 ? 'excellent' : 'good';
}
const WORDS = { brilliant: 'Brilliant', great: 'Great move', best: 'Best move', excellent: 'Excellent', good: 'Good', inaccuracy: 'Inaccuracy', mistake: 'Mistake', miss: 'Miss', blunder: 'Blunder' };
// Who is who: the player of each colour beside the board, the one at the bottom below it.
// The eval bar beside the board: White's winning chances after the move shown, filled from the side at the
// bottom, with Stockfish's number (pawns, or M and the moves to mate) at the end of the side ahead.
// Stockfish here on positions the game never had (Play from here): centipawns from White, by FEN.
const evals = new Map();
function tryEval(fen, bottom) {
  if (evals.has(fen)) return evals.get(fen);
  evals.set(fen, null);
  engineEval(fen).then((r) => { evals.set(fen, r.cp); if (tryOut && tryBoard(tryOut).b.fen() === fen) evalBar(bottom); }).catch(() => {});
  return null;
}
function evalBar(bottom) {
  const el = $('#gm-eval'), i = idx - 1, a = tryOut ? null : g.analysis?.[i];
  el.hidden = !g.analysis;
  if (el.hidden) return;
  let cp = i < 0 ? 0 : cpAt(i) ?? 0;
  if (tryOut) { cp = tryEval(tryBoard(tryOut).b.fen(), bottom); if (cp === null) return; } // until Stockfish answers, the bar stays where it was
  const white = winPct(cp), up = bottom === 'w' ? white : 100 - white;
  const text = a?.mate !== undefined ? `M${Math.abs(a.mate)}` : Math.abs(cp) >= 1000 ? 'M' : (Math.abs(cp) / 100).toFixed(1);
  el.querySelector('i').style.height = `${up}%`;
  el.querySelector('span').textContent = text;
  el.classList.toggle('low', up >= 50); // the number sits at the end of the side ahead
  el.classList.toggle('bw', bottom === 'b'); // black at the bottom: the dark part fills from below
  el.setAttribute('aria-label', `Evaluation: ${cp >= 0 ? 'White' : 'Black'} ${text}`);
}
// Lichess keeps a best move only at the slips: any other position asks Stockfish here, once.
const asked = new Map();
function bestHere(fen) {
  if (asked.has(fen)) return asked.get(fen);
  asked.set(fen, null);
  engineEval(fen).then((r) => {
    let m = null;
    try { m = r.best && new Chess(fen).move({ from: r.best.slice(0, 2), to: r.best.slice(2, 4), promotion: r.best[4] || 'q' }); } catch {}
    asked.set(fen, m);
    if (showBest) drawPosition();
  });
  return null;
}
function drawPosition() {
  if (tryOut) return drawTry();
  $('#board').classList.remove('looking-back');
  const c = new Chess(fens[idx]);
  const arrows = [];
  let last = idx ? { from: moves[idx - 1].from, to: moves[idx - 1].to } : null;
  if (lesson && idx === lesson.at) { // the lesson's stop: their move in green, the one you usually play in red
    if (lesson.yours) arrows.push([lesson.yours.from, lesson.yours.to, RED]);
    if (lesson.theirs) arrows.push([lesson.theirs.from, lesson.theirs.to, GREEN]);
    last = null;
  } else if (focus !== null && idx === focus) { // a key moment: the move played in red, the better one in green
    const m = moves[focus], b = bestMove(focus);
    if (!b || b.san !== m.san) arrows.push([m.from, m.to, RED]);
    if (b) arrows.push([b.from, b.to, GREEN]);
    last = null;
  }
  const best = showBest && focus === null && !(lesson && idx === lesson.at) ? (idx < moves.length && bestMove(idx)) || bestHere(fens[idx]) : null;
  if (best) arrows.push([best.from, best.to, GREEN]);
  const bottom = (side === 'white') !== flip ? 'w' : 'b';
  drawBoard($('#board'), c, { side: bottom, last, arrows, mark: focus === null && idx && kindOf(idx - 1) ? { sq: moves[idx - 1].to, kind: kindOf(idx - 1) } : null });
  evalBar(bottom);
  const i = idx - 1, k = idx ? kindOf(i) : null;
  const fb = focus !== null && idx === focus ? bestMove(focus) : null;
  $('#here').innerHTML = focus !== null && idx === focus
    ? (fb && fb.san === moves[focus].san ? `${moveNo(focus)} <b>${fb.san}</b> was played here (green), the best move.` : `${moveNo(focus)} <b>${moves[focus].san}</b> was played here (red)${fb ? `; <b>${fb.san}</b> (green) was better` : ''}.`)
    : showBest ? (best ? `Best move here: <b>${best.san}</b> (green).${idx < moves.length ? ` ${moveNo(idx)} <b>${moves[idx].san}</b> was played.` : ''}` : c.isGameOver() ? 'The game ended here.' : 'Stockfish is looking…')
    : idx ? `${moveNo(i)} <b>${moves[i].san}</b>${k ? ` <span class="gm-kindnow k-${k}"><span class="mark k-${k} legend-badge">${GLYPH[k]}</span>${WORDS[k]}</span>` : ''}${g.analysis ? ` · ${P.your} chances ${Math.round(chanceAt(i))}%` : ''}` : 'The start position.';
  document.querySelectorAll('.gm-move').forEach((b) => b.classList.toggle('on', Number(b.dataset.i) === idx - 1));
  const cur = document.querySelector('.gm-move.on');
  // Keep the current move in view inside the move list only, never scrolling the page
  const list = cur?.closest('ol');
  if (list) list.scrollTop = cur.offsetTop - list.offsetTop - list.clientHeight / 2;
  const dot = document.querySelector('.gm-graph .now');
  if (dot) dot.setAttribute('x1', gx(idx - 1)), dot.setAttribute('x2', gx(idx - 1));
}
const W = 300, H = 70;
const gx = (i) => (moves.length ? (Math.max(0, i + 1) / moves.length) * W : 0);
// The turning points as small numbers in a strip under the graph, at their move, pushed apart when close.
function pins() {
  let last = -9;
  const at = turningPoints().map((x) => (last = Math.max((gx(x.i) / W) * 100, last + 5)));
  return at.length ? `<div class="gm-tp-strip" aria-hidden="true">${at.map((l, n) => `<span class="gm-tp-pin" style="left:${Math.min(l, 97)}%">${n + 1}</span>`).join('')}</div>` : '';
}
function graph() {
  if (!g.analysis) return '';
  let prev = 50; // a move with no eval (often the last) keeps the one before instead of jumping to 50%
  const pts = [[0, 50], ...moves.map((_, i) => [gx(i), (prev = g.analysis[i] ? chanceAt(i) : prev)])];
  const yy = (c) => H - (c / 100) * H;
  const line = pts.map(([x, c], k) => `${k ? 'L' : 'M'}${x.toFixed(1)},${yy(c).toFixed(1)}`).join('');
  const area = `${line}L${W},${H}L0,${H}Z`;
  // The slips as dots, in the move list's colours: red blunders, orange mistakes, yellow inaccuracies;
  // yours filled, your opponent's as rings.
  const dots = moves.map((_, i) => [i, g.analysis[i]?.judgment?.name]).filter(([, j]) => j && j !== 'Inaccuracy') // only the slips that mattered: fewer dots
    .map(([i, j]) => `<circle class="${j}${mine(i) ? '' : ' theirs'}" cx="${gx(i).toFixed(1)}" cy="${yy(chanceAt(i)).toFixed(1)}" r="${j === 'Inaccuracy' ? 2.5 : 3}"/>`).join('');
  return `<figure class="gm-graph"><div class="gm-graph-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${P.Your} winning chances move by move">
      <path class="area" d="${area}"/><line class="mid" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/><path class="ln" d="${line}"/>${dots}
      <line class="now" x1="0" x2="0" y1="0" y2="${H}"/><rect class="hit" width="${W}" height="${H}"/></svg></div>${pins()}
    <figcaption>Above the line ${P.you} ${P.were} better. Red blunders, orange mistakes; rings are ${isMe ? 'your opponent' : 'the other player'}.</figcaption></figure>`;
}
// A player's name as a link to their profile here (anonymous players have none).
function who(colour, fallback = 'anonymous') {
  const id = g.players[colour].user?.id;
  return id ? `<a class="gm-who" href="profile.html?u=${encodeURIComponent(id)}" title="${esc(nick(id))}'s profile">${esc(nick(id))}</a>` : esc(fallback);
}
function render() {
  const s = story(), list = moments(), pairs = [], king = (c) => `<img src="pieces/${c}K.svg" alt="">`;
  for (let i = 0; i < moves.length; i += 2) pairs.push(i);
  const notes = (i) => list.filter((x) => x.i === i || x.i === i + 1).map((x) => `<li class="gm-note j-${x.j}">${noteOf(x)}</li>`).join('');
  $('#gm-strip').innerHTML = `<h1 class="gm-title">${king('w')}${who('white', 'White')} <small>${g.players.white.rating || ''}</small> <span>vs</span> ${king('b')}${who('black', 'Black')} <small>${g.players.black.rating || ''}</small></h1>
    <p class="gm-line">${g.opening?.name ? `<b>${esc(g.opening.name)}</b> · ` : ''}${g.speed} · ${new Date(g.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · <span class="${g.winner === side ? 'pf-good' : g.winner ? 'pf-bad' : ''}">${s.head}</span> · <a href="${isCC(name) ? ccGameUrl(g.id) : `https://lichess.org/${g.id}${side === 'black' ? '/black' : ''}`}" target="_blank" rel="noopener">On ${isCC(name) ? 'Chess.com' : 'Lichess'}</a></p>`;
  $('#gm-left').innerHTML = `<section class="gm-moves"><h2>Moves</h2><ol>${pairs.map((i) => `<li><span class="n">${i / 2 + 1}.</span>${[i, i + 1].filter((k) => k < moves.length).map((k) => {
      const j = kindName(k);
      return `<button type="button" class="gm-move${j ? ` j-${j}` : ''}" data-i="${k}">${moves[k].san}${j ? GLYPHS[j] || PRAISE[j] : ''}</button>`;
    }).join('')}</li>${notes(i)}`).join('')}</ol></section>`;
  $('#game').innerHTML = `
    <section class="gm-story">
      ${s.acc ? `<p class="gm-acc">Accuracy: <b>${s.acc[0]}%</b> ${P.you}, <b>${s.acc[1] ?? '–'}%</b> ${oppName()}</p>` : ''}
      ${g.analysis ? '' : `<p class="gm-noan">This game has no computer analysis yet, so there is no read on what went well or badly. <button type="button" class="cta" data-analyse>Analyse it now</button> <small>About ${Math.max(2, Math.round(moves.length * 0.035))} seconds, with Stockfish in your browser.</small></p>`}
    </section>
    ${g.analysis ? recap(s) : ''}
    ${g.analysis ? `<section class="gm-story">${s.good.length ? `<h2 class="pf-good">What went well</h2><ul>${s.good.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}
      ${s.bad.length ? `<h2 class="pf-bad">What went badly</h2><ul>${s.bad.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}</section>` : ''}
    <section class="gm-impact" id="gm-impact"></section>`;
  $('#gm-left').querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.i) + 1)));
  document.querySelectorAll('[data-moment]').forEach((b) => b.addEventListener('click', () => {
    focus = idx = Number(b.dataset.moment); tryOut = null; drawPosition(); // yours or theirs: the move played in red, the better one in green
    $('#board').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); // on a phone the board is further up
  }));
  const bb = $('#best');
  bb.hidden = false;
  $('#game').querySelector('[data-analyse]')?.addEventListener('click', analyse);
  $('#game').querySelectorAll('[data-at]').forEach((b) => b.addEventListener('click', () => { go(Number(b.dataset.at)); $('#board').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }));
  $('#gm-graph-slot').innerHTML = graph(); // under the board, as wide as it
  const svg = $('#gm-graph-slot').querySelector('.gm-graph svg');
  svg?.addEventListener('click', (e) => { const r = svg.getBoundingClientRect(); go(Math.round(((e.clientX - r.left) / r.width) * moves.length)); });
  drawPosition();
  impact();
}
// How this game affected your stats: the card read from your games in this time control with and
// without it, skill by skill (only what changed), and the style if it changed.
async function impact() {
  await gamesReady;
  // The games the profile card of this time control reads: its own last 500 when fetched, the analyses of
  // the player's games laid over them, so the "now" numbers match the card.
  const mixed = storedGames(name) || [], own = storedGames(`${name}~${g.speed}`), done = new Map(mixed.filter((x) => x.analysis).map((x) => [x.id, x]));
  const newer = own ? mixed.filter((x) => x.speed === g.speed && x.createdAt > (own[0]?.createdAt || 0)) : []; // played since, as the card has them
  const el = $('#gm-impact'), all = own ? [...newer, ...own].slice(0, 500).map((x) => (x.id === g.id ? g : (!x.analysis && done.get(x.id)) || x)) : mixed.filter((x) => x.speed === g.speed);
  // Only once the game is analysed: without it, only the result and the clock count, and the analysis
  // would then move the numbers again.
  if (!el || !g.analysis || !all.some((x) => x.id === g.id) || all.length < 50) return;
  el.innerHTML = `<p class="info">Working out how this game affected ${P.your} stats…</p>`;
  const [withIt, without] = await Promise.all([profileFromRaw(name, all), profileFromRaw(name, all.filter((x) => x.id !== g.id))]);
  const a = fineSkillsOf(withIt), b = fineSkillsOf(without, withIt), card = skillsOf(withIt); // card: the numbers the profile card shows
  const known = (xs) => xs.filter((x) => x.v !== null), ovr = (xs) => (known(xs).length ? known(xs).reduce((t, x) => t + x.v, 0) / known(xs).length : null);
  // One game moves a skill by a fraction of a point, so unrounded and shown to one decimal: the card's
  // own numbers (your rating sets the card's level, so a won or lost game lifts or lowers them all).
  const tenth = (d) => Math.round(d * 10) / 10;
  const moved = a.map((x, i) => ({ label: x.label, now: card[i].v, d: x.v !== null && b[i].v !== null ? tenth(x.v - b[i].v) : 0 })).filter((x) => x.now !== null);
  // Overall over the skills known both with and without the game, so a skill that only one of them has
  // (it unlocks or locks with this game) does not swing it against the skills shown.
  const both = a.map((x, i) => i).filter((i) => a[i].v !== null && b[i].v !== null);
  const dOvr = both.length ? tenth(both.reduce((t, i) => t + a[i].v - b[i].v, 0) / both.length) : 0, style = withIt.type?.[0]?.name, was = without.type?.[0]?.name;
  const sign = (d) => (d > 0 ? `+${d}` : d < 0 ? `${d}`.replace('-', '−') : '±0');
  const way = (d) => (d > 0 ? 'up' : d < 0 ? 'down' : 'same');
  // What it gave and what it took: green to the right of the middle, red to the left, the biggest gain first.
  const rows = [...(ovr(a) !== null ? [{ label: 'Overall', d: dOvr, now: Math.round(ovr(card)) }] : []), ...moved].sort((x, y) => y.d - x.d), most = Math.max(0.5, ...rows.map((x) => Math.abs(x.d)));
  el.innerHTML = `<h2>What this game did to ${P.your} ${g.speed} stats</h2>
    ${rows.length ? `<div class="gm-dv">${rows.map((x) => `<span>${x.label}</span><div class="tr"><i class="${way(x.d)}" style="width:${Math.abs(x.d) / most * 50}%"></i></div><b class="${way(x.d)}">${sign(x.d)}</b><small>now ${x.now}</small>`).join('')}</div>`
      : `<p class="info">This game hardly moved ${P.your} stats: under a tenth of a point each.</p>`}
    ${style && was && style !== was ? `<p>It changed ${P.your} style: <b>${esc(was)}</b> → <b>${esc(style)}</b>.</p>` : ''}`;
}
function go(n) { focus = null; tryOut = null; idx = Math.max(0, Math.min(moves.length, n)); drawPosition(); }

async function analyse() {
  window.track?.('analyse', `${name}: game ${g.id}`); // a profile's run says until N instead
  const btn = $('[data-analyse]');
  btn.disabled = true;
  const c = new Chess(), cps = [], best = [];
  for (let k = 0; k < moves.length; k++) {
    c.move(moves[k].san);
    const r = await engineEval(c.fen());
    cps.push(r.cp);
    best[cps.length] = r.best;
    btn.textContent = `Analysing… ${Math.round(((k + 1) / moves.length) * 100)}%`;
  }
  applyEvals(g, cps, best);
  keepGame(name, g);
  render();
}

// Play from here, as on Lichess: from the position on the board you play on with your own colour
// against Maia at your opponent's rating, say from just before a blunder, to try the other move.
// Moving a piece without the button tries a line: you move both sides and nobody answers.
let tryOut = null;
const within = (ms, p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
function startTry(maia) {
  const c = new Chess(fens[idx]), me = side === 'white' ? 'w' : 'b', pl = g.players[side === 'white' ? 'black' : 'white'];
  const bottom = (side === 'white') !== flip ? 'w' : 'b'; // the board stays turned as it was
  tryOut = { c, me, maia, bottom, rating: Math.round(pl.rating || 1500), from: idx, sel: null, last: idx ? { from: moves[idx - 1].from, to: moves[idx - 1].to } : null, busy: false, view: null };
  focus = null;
  drawPosition();
  if (maia && c.turn() !== me && !c.isGameOver()) maiaReply(tryOut);
}
// view: how many of your moves on the board shows while you step back with the arrows; null is now,
// below 0 is that many moves of the game before you took over.
function tryBoard(t) {
  if (t.view === null) return { b: t.c, last: t.last };
  if (t.view < 0) { const k = t.from + t.view; return { b: new Chess(fens[k]), last: k ? { from: moves[k - 1].from, to: moves[k - 1].to } : null }; }
  const b = new Chess(fens[t.from]), h = t.c.history({ verbose: true }).slice(0, t.view);
  h.forEach((m) => b.move(m.san));
  const l = h.at(-1);
  return { b, last: l ? { from: l.from, to: l.to } : t.view === 0 ? (t.from ? { from: moves[t.from - 1].from, to: moves[t.from - 1].to } : null) : null };
}
function stepTry(n) {
  const t = tryOut, len = t.c.history().length, v = Math.max(-t.from, Math.min(len, n));
  t.view = v === len ? null : v; t.sel = null; drawTry();
}
function drawTry() {
  const t = tryOut, c = t.c, bottom = t.bottom, { b, last } = tryBoard(t);
  const best = showBest && !t.busy && !b.isGameOver() ? bestHere(b.fen()) : null;
  drawBoard($('#board'), b, { side: bottom, sel: t.sel, last, arrows: best ? [[best.from, best.to, GREEN]] : [] });
  $('#board').classList.toggle('looking-back', t.view !== null);
  evalBar(bottom);
  const end = c.isCheckmate() ? (!t.maia ? 'Checkmate.' : c.turn() === t.me ? 'Checkmate: Maia wins.' : 'Checkmate! You win.') : c.isDraw() ? 'A draw.' : '';
  $('#here').innerHTML = `${end || (t.view < 0 ? 'Looking back at the game. A move here plays on from this position; → goes forward again.' : t.view !== null ? 'Looking back at your moves. A move here plays on from this position; → goes forward again.' : t.busy ? `Maia ${t.rating} is thinking…` : !t.maia ? `Trying a line: you move both sides. <b>Play from here</b> plays it on against Maia.` : `Your move. You play on from ${t.from ? `after ${moveNo(t.from - 1)} ${moves[t.from - 1].san}` : 'the start'} against Maia at ${t.rating}.`)}${best ? ` Best move: <b>${best.san}</b> (green).` : ''}
    <span class="gm-try-btns"><button type="button" class="ghost" id="try-undo"${c.history().length ? '' : ' disabled'}>Take back</button><button type="button" class="ghost" id="try-back">Back to the game</button></span>`;
  $('#try-back').onclick = () => go(t.from);
  $('#try-undo').onclick = () => { if (t.busy) return; t.view = null; c.undo(); if (t.maia && c.turn() !== t.me) c.undo(); t.sel = null; const h = c.history({ verbose: true }).at(-1); t.last = h ? { from: h.from, to: h.to } : null; drawTry(); if (t.maia && c.turn() !== t.me) maiaReply(t); };
}
function ended(t) {
  if (!t.maia) return;
  if (t.c.isCheckmate()) t.c.turn() === t.me ? banner('Checkmated', 'lost') : (banner('Checkmate!'), confetti(110));
  else if (t.c.isDraw()) banner('Draw', 'draw');
}
async function tryMove(from, to) {
  const t = tryOut;
  if (!t || t.busy) return false;
  if (t.view !== null) { const len = t.c.history().length; for (let k = t.view; k < len; k++) t.c.undo(); t.view = null; } // play on from where you stepped back to
  if (t.maia && t.c.turn() !== t.me) return false;
  let m;
  try { m = t.c.move({ from, to, promotion: 'q' }); } catch { return false; }
  t.sel = null; t.last = { from: m.from, to: m.to };
  if (t.c.isGameOver() || !t.maia) return drawTry(), ended(t), true;
  await maiaReply(t);
  return true;
}
async function maiaReply(t) {
  t.busy = true; drawTry();
  const legal = t.c.moves({ verbose: true });
  const { maia3Move } = await import('./maia3.js?v=20261217085113'), { maiaMove, MAIA_MAX } = await import('./maia.js?v=20261217085113'); // loaded on the first move only: the nets are big
  let r = null;
  try { r = (await within(20000, maia3Move(t.c.fen(), legal, t.rating, t.rating))).move; } catch (e) { console.warn(e); }
  if (!r && t.rating < MAIA_MAX + 100) try { r = (await within(15000, maiaMove(t.rating, [t.c.fen()], legal))).move; } catch (e) { console.warn(e); }
  if (tryOut !== t) return; // left while Maia thought
  if (!r) { const e = await engineEval(t.c.fen()); r = e.best && { from: e.best.slice(0, 2), to: e.best.slice(2, 4), promotion: e.best[4] }; }
  t.busy = false;
  if (r) { const a = t.c.move({ from: r.from, to: r.to, promotion: r.promotion || 'q' }); t.last = { from: a.from, to: a.to }; }
  drawTry(); ended(t);
}
// A piece of the side to move, picked up in the game itself, starts playing on from that position.
const shown = () => (tryOut ? tryBoard(tryOut).b : new Chess(fens[idx]));
const mover = (sq) => { const b = shown(), p = b.get(sq); return !timer && (!tryOut || !tryOut.busy) && p?.color === b.turn() && (!tryOut || tryOut.view < 0 || !tryOut.maia || b.turn() === tryOut.me); };
// Looking back before the take-over: a move there starts over from that position.
const restart = (maia = tryOut.maia) => { idx = tryOut.from + tryOut.view; startTry(maia); };
enableDrag($('#board'), {
  canDrag: mover,
  onDrop: (from, to) => { if (tryOut?.view < 0) restart(); if (!tryOut) startTry(false); tryMove(from, to).then((ok) => { if (!ok && tryOut) drawTry(); }); },
});
$('#board').addEventListener('click', (e) => {
  const b = e.target.closest('.sq');
  if (!b || timer) return;
  const sq = b.dataset.sq;
  if (!tryOut || tryOut.view < 0) { if (!mover(sq)) return; if (tryOut) restart(); else startTry(false); }
  const t = tryOut;
  if (t.busy) return;
  const here = tryBoard(t).b;
  if (t.sel && t.sel !== sq && here.moves({ square: t.sel, verbose: true }).some((m) => m.to === sq)) return void tryMove(t.sel, sq);
  t.sel = here.get(sq)?.color === here.turn() && (!t.maia || here.turn() === t.me) && t.sel !== sq ? sq : null;
  drawTry();
});
$('#try').addEventListener('click', () => {
  const t = tryOut;
  if (t?.view < 0) return restart(true);
  if (!t || t.maia) return startTry(true);
  if (t.view !== null) { for (let k = t.view, len = t.c.history().length; k < len; k++) t.c.undo(); t.view = null; } // the line you tried, up to where you stand, is played on
  t.maia = true; drawTry();
  if (t.c.turn() !== t.me && !t.c.isGameOver()) maiaReply(t);
});
$('#first').addEventListener('click', () => go(0));
$('#prev').addEventListener('click', () => (tryOut ? stepTry((tryOut.view ?? tryOut.c.history().length) - 1) : go(idx - 1)));
$('#next').addEventListener('click', () => (tryOut ? stepTry((tryOut.view ?? tryOut.c.history().length) + 1) : go(idx + 1)));
$('#last').addEventListener('click', () => go(moves.length));
$('#flip').addEventListener('click', () => { flip = !flip; drawPosition(); });
$('#best').addEventListener('click', (e) => { showBest = !showBest; focus = null; e.currentTarget.setAttribute('aria-pressed', showBest); e.currentTarget.textContent = showBest ? 'Hide best move' : 'Show best move'; drawPosition(); });
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea')) return;
  if (tryOut && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) $(e.key === 'ArrowLeft' ? '#prev' : '#next').click();
  else if (e.key === 'ArrowLeft') go(idx - 1);
  else if (e.key === 'ArrowRight') go(idx + 1);
  else if (e.key === 'Home') go(0);
  else if (e.key === 'End') go(moves.length);
});

// A lesson from "A player to learn from": ?play=1&at=<ply>&note=…&mine=<your usual move>. The game plays
// itself a move a second and stops at the ply where you usually go wrong, the player's move in green and
// yours in red, with the note; Play on goes to the end. Any button press stops it.
let lesson = null, timer = null;
const stopPlay = () => { clearInterval(timer); timer = null; };
function playTo(end, then) {
  stopPlay();
  timer = setInterval(() => { if (idx >= end) { stopPlay(); then?.(); } else go(idx + 1); }, 1000);
}
function startLesson() {
  const at = Math.min(Number(q.get('at')) || moves.length, moves.length), mine = q.get('mine');
  const yours = mine && (() => { try { return new Chess(fens[at]).move(mine); } catch { return null; } })();
  lesson = { at, theirs: moves[at], yours };
  go(0);
  // Stockfish reads the game while it plays, so the stop can say which move holds up and the slips show.
  const analysed = g.analysis || !$('[data-analyse]') ? Promise.resolve() : analyse();
  const intro = (q.get('intro') || '').split('\n').filter(Boolean);
  document.querySelector('#here').insertAdjacentHTML('beforebegin', `<div class="gm-lesson" id="gm-lesson">${intro.length ? intro.map((t) => `<p>${esc(t)}</p>`).join('') : '<p><b>Watch:</b> the game plays itself and stops where it matters.</p>'}</div>`);
  const run = () => playTo(at, async () => {
    const el = $('#gm-lesson');
    el.innerHTML = `<p>${esc(q.get('note') || 'This is the moment to look at.')}</p><p class="gm-verdict">Stockfish is checking the moves…</p><button type="button" class="cta" id="gm-on">Play on</button>`;
    drawPosition();
    $('#gm-on').addEventListener('click', () => { el.remove(); lesson = null; playTo(moves.length); });
    await analysed;
    const v = await verdict(at, yours, moves[at]).catch(() => null);
    const out = el.querySelector('.gm-verdict');
    if (out) out.innerHTML = v || '';
  });
  if (!intro.length) return run();
  // First what to look for, in a box over the page; the game starts when it is closed.
  const d = document.createElement('dialog');
  d.className = 'gm-intro';
  d.innerHTML = `<h2>What to watch</h2>${intro.map((t) => `<p>${esc(t)}</p>`).join('')}<form method="dialog"><button class="cta">Start watching</button></form>`;
  document.body.append(d);
  d.addEventListener('close', () => { d.remove(); run(); });
  d.showModal();
}
// Your usual move against theirs at the lesson's stop, as winning chances for the side to move, and
// the answer that punishes yours: what makes one move better than the other.
async function verdict(at, yours, theirs) {
  const white = new Chess(fens[at]).turn() === 'w';
  const check = async (m) => {
    const c = new Chess(fens[at]); c.move(m.san);
    const r = await engineEval(c.fen());
    let reply = null;
    try { reply = r.best && c.move({ from: r.best.slice(0, 2), to: r.best.slice(2, 4), promotion: r.best[4] }).san; } catch {}
    return { pct: Math.round(winPct(white ? r.cp : -r.cp)), reply };
  };
  const b = await check(theirs);
  const who = esc(nick(name));
  if (!yours || yours.san === theirs.san) return `Stockfish: after ${who}'s <b>${theirs.san}</b> the side to move here has <b>${b.pct}%</b> winning chances.`;
  const a = await check(yours), d = b.pct - a.pct;
  return `<span class="gm-vs"><span class="bad">Your usual <b>${yours.san}</b>: ${a.pct}% winning chances${a.reply ? `; the best answer to it is <b>${a.reply}</b>` : ''}.</span>
    <span class="good">${who}'s <b>${theirs.san}</b>: ${b.pct}%.</span></span>
    ${d >= 8 ? `That is the difference between you here: ${theirs.san} keeps ${d} percent more of the game. Next time you reach this, play ${theirs.san}.`
      : d <= -8 ? `Here your move is actually the stronger one. The difference is in what comes after: play on and watch how ${who} goes on.`
      : 'Both moves are about as good. The difference is in the plan that follows: play on and watch the next few moves.'}`;
}
document.querySelector('.controls')?.addEventListener('click', () => { if (timer) stopPlay(); }, true);

if (!name || !id) $('#profile-msg').innerHTML = 'Open a game from <a href="profile.html">your profile</a>.';
else load().then(render).then(() => { if (q.get('play')) startLesson(); }).catch((err) => { $('#profile-msg').textContent = err.message; });
