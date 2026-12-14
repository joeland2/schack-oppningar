// A month of posts for Later (later.com), which publishes each one to Instagram and TikTok:
// node tools/later_pack.mjs [first YYYY-MM-DD]   (needs Chrome and ffmpeg; no server)
// Writes later-pack/ (not committed): one post a day in a mix of trap videos, pro cards, opening guides and
// site features, each with its 1080x1350 picture (or video + Reel cover) and a caption that fits both apps.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { root } from './page-shell.mjs';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', out = root + 'later-pack/';
const first = process.argv[2] ? Date.parse(process.argv[2]) / 864e5 : Math.floor(Date.now() / 864e5) + 1;
mkdirSync(out, { recursive: true });
const shot = (page, q, file) => (execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--window-size=1080,1350', '--virtual-time-budget=8000', '--allow-file-access-from-files', `--screenshot=${out}${file}`, `file://${root}tools/${page}?${new URLSearchParams(q)}`], { stdio: 'ignore' }), file);
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const read = (p) => readFileSync(root + p, 'utf8');
const TAGS = '#chess #chesstok #chessopenings #chesstips #chessgame #schack';

// Trap videos: the bot's own caption (video_post.mjs, DRY_RUN), with the link pointed at the bio.
const videos = readdirSync(root + 'videos').filter((f) => f.endsWith('.mp4')).sort().map((f) => ['trap', () => {
  const slug = f.replace('.mp4', ''), day = readdirSync(root + 'videos').filter((x) => x.endsWith('.mp4')).sort().indexOf(f);
  const [, ...cap] = execFileSync('node', ['tools/video_post.mjs'], { cwd: root, env: { ...process.env, DRY_RUN: '1', DAY: String(day || 10) } // DAY=0 is falsy there and means today }).toString().trim().split('\n');
  // Reel cover: the trap picture centred on 9:16, so Instagram's 3:4 grid crop keeps all of it.
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', `${root}img/ig/traps-${slug}.png`, '-vf', 'pad=1080:1920:0:285:0x12100e', `${out}${slug}-cover.png`]);
  // TikTok shows a video's first frame on the profile grid: open on the cover for 0.2 s.
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-loop', '1', '-t', '0.2', '-i', `${out}${slug}-cover.png`, '-i', `${root}videos/${f}`, '-filter_complex', '[0]fps=30,format=yuv420p,setsar=1[a];[1:v]setsar=1[b];[a][b]concat=n=2:v=1:a=0[v];[1:a]adelay=200:all=1[au]', '-map', '[v]', '-map', '[au]', '-c:v', 'libx264', '-crf', '20', '-c:a', 'aac', `${out}${f}`]);
  return { kind: 'trap video', file: `${out}${f}`, cover: `${out}${slug}-cover.png`, caption: cap.join('\n').trim().replace(/Play it yourself on the board: (\S+)/, 'Play it yourself on the board: link in bio ($1)') };
}]);

// Pro cards: the first account on the player's page.
const PROS = ['magnus-carlsen', 'hikaru-nakamura', 'levy-rozman', 'alexandra-botez', 'alireza-firouzja', 'anna-cramling', 'fabiano-caruana', 'eric-rosen', 'hans-niemann', 'nihal-sarin'];
const pros = PROS.map((slug, n) => [`pro-${['num', 'bars', 'say'][n % 3]}`, () => {
  const html = read(`players/${slug}.html`), sec = html.split('<section class="pl-acct">')[1];
  const name = unesc(html.match(/<h1>([^<]*)'s chess style<\/h1>/)?.[1] || html.match(/<h1>([^<]*)<\/h1>/)[1]);
  const [, acct, site, rating, speed, games] = sec.match(/<h2>([^<]*?) <small>([^·]*) · (\d+) (\w+) · (\d+) games read<\/small>/).map((x) => x.trim());
  const [, style, overall] = sec.match(/<b>([^<]*)<\/b> · overall (\d+)/);
  const skills = [...sec.matchAll(/<span>([^<]*)<\/span><i[^>]*><\/i><b>([^<]*)<\/b>/g)].map((m) => [m[1], m[2]]);
  const side = (s) => [...(sec.split(`<h3>As ${s}</h3>`)[1] || '').split('</ul>')[0].matchAll(/<span>([^<]*)<\/span><small>(\d+) games · scores (\d+%)<\/small>/g)].map((m) => [unesc(m[1]), m[2], m[3]]);
  const white = side('White'), black = side('Black'), title = unesc(html.match(/class="trap-lead">([A-Z]{2,3}) /)?.[1] || '') || 'Creator';
  const best = [...white, ...black].filter((o) => +o[1] >= 30).sort((a, b) => parseInt(b[2]) - parseInt(a[2]))[0];
  const file = shot('post-card.html', { d: JSON.stringify({ kind: 'pro', look: ['num', 'bars', 'say'][n % 3], name, title, acct: `${site} ${speed} ${rating}`, style, overall, skills, best }) }, `pro-${slug}.png`);
  return { kind: 'pro card', file: out + file, caption: `How does ${name} really play? We read ${games} rated ${speed} games from ${acct} on ${site}: ${style}, overall ${overall}.\n\n${skills.filter((s) => s[1] !== '–').map((s) => `${s[0]} ${s[1]}`).join(' · ')}${best ? `\nBest opening: ${best[0]}, ${best[2]} over ${best[1]} games.` : ''}\n\nWhat's your chess style? Get your own card from your Lichess or Chess.com games, free: link in bio (chesslabs.gg/profile).\n\n${TAGS} #${name.toLowerCase().replace(/[^a-z]/g, '')}` };
}]);

// Opening guides: the page's own numbers.
const OPENINGS = ['caro-kann-defense', 'london-system', 'sicilian-defense', 'italian-game', 'scandinavian-defense'];
const openings = OPENINGS.map((slug, n) => [`opening-${['num', 'moves'][n % 2]}`, () => {
  const html = read(`opening/${slug}.html`), name = unesc(html.match(/<h1>([^<]*)<\/h1>/)[1]), lead = unesc(html.match(/class="trap-lead">([\s\S]*?)<\/p>/)[1]);
  const moves = html.match(/data-moves="([^"]*)"/)[1], side = html.match(/data-side="([wb])"/)?.[1] || 'w', score = lead.match(/(White|Black) scores (\d+%)/);
  const file = shot('post-card.html', { d: JSON.stringify({ kind: 'opening', look: ['num', 'moves'][n % 2], pairs: moves.split(' ').reduce((a, m, i) => (i % 2 ? (a[a.length - 1] += ` ${m}`) : a.push(m), a), []), name, moves: moves.split(' ').map((m, i) => (i % 2 ? '' : `${i / 2 + 1}.`) + m).join(' '), side: side === 'b' ? 'Black' : 'White', score: score ? score[2] : '', games: '8,000,000' }) }, `opening-${slug}.png`);
  return { kind: 'opening guide', file: out + file, caption: `${name}: ${lead}\n\nHow popular it is at every rating, the replies you will meet, and a trainer that plays them against you, free: link in bio (chesslabs.gg/opening/${slug}).\n\nFrom 8,000,000 rated Lichess blitz games.\n\n${TAGS} #${name.toLowerCase().replace(/[^a-z]/g, '')}` };
}]);

// Site features: a short pitch each, in the site's own words.
const FEATURES = [
  ['profile', "What's your chess", 'style?', 'Your card, read from your own Lichess or Chess.com games.', 'Get your card', 'Attacker, Grinder, Trickster, Guardian? Chess Labs reads your last games on Lichess or Chess.com and draws your card: your play style, your skills from attack to speed, and the openings you choose. It takes a minute.\n\nGet yours free: link in bio (chesslabs.gg/profile).'],
  ['practice', 'Train what you', 'lose.', 'A plan built from your own games: weakest skills first.', 'Start your plan', 'Chess Labs builds a training plan from your own Lichess games: your weakest skills first, puzzles from your own mistakes, and the openings that cost you points.\n\nStart your plan free: link in bio (chesslabs.gg/practice).'],
  ['blunder', 'Spot the', 'blunder.', 'One move threw your game away. Can you find it?', 'Try it', 'A few moves from one of your own games play out, and one of yours threw the game away. Can you spot which one? Then see the move that was there.\n\nTry it with your games: link in bio (chesslabs.gg/blunder).'],
  ['rivals', 'Know your', 'rivals.', 'Every game against the players you meet again and again.', 'See your rivals', 'The players you meet again and again on Lichess, and every game between you: who leads, how each of you wins, and what works against them.\n\nSee your rivals: link in bio (chesslabs.gg/rivals).'],
  ['pros', 'Think like the', 'pros.', 'Find the move top players found, then see why it works.', 'Play them', 'Positions from real games by top players. Find the move they found, then see Stockfish explain why it works.\n\nPlay them free: link in bio (chesslabs.gg/pros).'],
].map(([slug, head, accent, sub, cta, text], n) => [`feature-${['dark', 'piece'][n % 2]}`, () => ({ kind: 'site feature', file: out + shot('post-card.html', { d: JSON.stringify({ kind: 'feature', look: ['dark', 'piece'][n % 2], piece: 'NKQRB'[n], kicker: 'Chess Labs', head, accent, sub, cta: `${cta} · chesslabs.gg` }) }, `feature-${slug}.png`), caption: `${text}\n\n${TAGS} #chesstraining` })]);

// Order: no kind two days running, and in the 3-wide grid no picture shares its colour with the one beside
// or above it (traps have a board, so they count as their own colour). Seeded search, so the same every run.
const COLOUR = { trap: 't', 'pro-num': 'cream', 'opening-moves': 'cream', 'pro-bars': 'dark', 'feature-dark': 'dark', 'opening-num': 'orange', 'feature-piece': 'orange', 'pro-say': 'green' };
const pool = [...videos, ...pros, ...openings, ...FEATURES];
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const fits = (seq, it) => { const i = seq.length, k = (x) => x[0].split('-')[0];
  return !(i && k(seq[i - 1]) === k(it)) && !(i % 3 && COLOUR[seq[i - 1][0]] === COLOUR[it[0]]) && !(i >= 3 && COLOUR[seq[i - 3][0]] === COLOUR[it[0]]); };
const place = (seq, rest) => { if (!rest.length) return seq;
  for (const it of [...rest].sort(() => rnd() - 0.5)) if (fits(seq, it)) { const r = place([...seq, it], rest.filter((x) => x !== it)); if (r) return r; }
  return null; };
const mix = place([], pool);
if (!mix) throw new Error('no order fits the colour rules');
const posts = mix.slice(0, 30).map(([look, make], i) => ({ date: new Date((first + i) * 864e5).toISOString().slice(0, 10), time: '18:00', look, ...make() }));
writeFileSync(out + 'posts.json', JSON.stringify(posts, null, 1));
console.log('later-pack/posts.json:', posts.length, 'posts from', posts[0].date, 'to', posts.at(-1).date, posts.map((p) => p.look).join(' '));
