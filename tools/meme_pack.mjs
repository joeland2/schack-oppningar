// Chess memes to share, one picture and caption each: node tools/meme_pack.mjs (needs Chrome) -> img/memes/meme-NN.png + memes.json (the Bluesky bot's list) and later-pack/memes.json (captions for Later)
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { root } from './page-shell.mjs';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', out = root + 'img/memes/';
mkdirSync(out, { recursive: true });
// [setup, punchline, piece]
const MEMES = [
  ['Me: I\'ll play solid today.', 'Move 6: sacrifices a knight for vibes', 'N'],
  ['Me: hangs my queen.', 'Also me: "it\'s a gambit"', 'Q'],
  ['Studies 40 openings for a month.', 'Opponent plays 1. a3', 'P'],
  ['Me after losing five in a row:', 'One more. To end on a win.', 'K'],
  ['My light-squared bishop at move 30:', 'Still on f1. Thinking about it.', 'B'],
  ['Opponent takes 40 seconds on a forced recapture.', 'What does he know that I don\'t', 'N'],
  ['Up two queens and a rook.', 'Stalemate. Good game.', 'K'],
  ['Opponent resigns.', 'Me, who had no idea I was winning: as planned', 'Q'],
  ['Castles queenside.', 'Every pawn on the board: hello', 'R'],
  ['The engine after my loss:', 'You were winning for 34 moves', 'K'],
  ['Me in a 1+0 game:', 'Premoves into a defended square. Again.', 'Q'],
  ['Thinks for four minutes.', 'In a five minute game. On move one.', 'P'],
  ['Opponent plays a move I didn\'t prepare.', 'Book is over. Welcome to the jungle.', 'N'],
  ['Me: I\'m good at endgames.', 'The endgame: king and pawn vs king', 'K'],
  ['Draw offer on move 8.', 'Declined. I came here to suffer.', 'R'],
  ['Every rating, from 800 to 2400:', 'I just need to blunder less', 'P'],
  ['London players, every single game:', 'd4, Bf4, e3. Since 2019.', 'B'],
  ['Me reviewing my game:', 'Brilliant. Brilliant. Blunder. Blunder. Resigns.', 'N'],
  ['My search history:', 'how to beat the Stafford Gambit (again)', 'N'],
  ['Opponent plays 2. Qh5.', 'Oh no. Not this guy.', 'Q'],
  ['Finds a fork in a puzzle in two seconds.', 'Misses the same fork in my game for 20 moves', 'N'],
  ['Me after one good game:', 'Maybe I should go pro', 'K'],
  ['Me: touches a piece.', 'Realises it hangs. Plays it anyway. With confidence.', 'B'],
  ['Opponent\'s rating: 400 points below mine.', 'Me, 25 moves later: resigns', 'K'],
];
const TONES = ['dark', 'cream', 'orange', 'green'];
const posts = MEMES.map(([top, bot, piece], n) => {
  const file = `meme-${String(n + 1).padStart(2, '0')}.png`, d = { kind: 'meme', tone: TONES[n % 4], top, bot, piece };
  execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--window-size=1080,1350', '--virtual-time-budget=8000', '--allow-file-access-from-files', `--screenshot=${out}${file}`, `file://${root}tools/post-card.html?${new URLSearchParams({ d: JSON.stringify(d) })}`], { stdio: 'ignore' });
  return { file: out + file, caption: `${top} ${bot} 😅\n\nTag the chess friend who does this.\n\nSee your own habits from your Lichess or Chess.com games, free: chesslabs.gg\n\n#chess #chessmemes #chesstok #chessplayer #chesshumor #schack` };
});
writeFileSync(root + 'later-pack/memes.json', JSON.stringify(posts, null, 1));
writeFileSync(out + 'memes.json', JSON.stringify(MEMES.map(([top, bot], n) => ({ file: `meme-${String(n + 1).padStart(2, '0')}.png`, text: `${top}\n${bot}` })), null, 1));
console.log(posts.length, 'memes in', out);
