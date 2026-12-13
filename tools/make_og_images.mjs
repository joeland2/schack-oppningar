// The share picture (og:image) of every guide page: img/og/<dir>-<slug>.png, 1200x630, drawn by
// tools/og-card.html with the page's title and position. page-shell.mjs uses a page's picture when it
// exists, og.png otherwise. Run after adding guide pages, then sh tools/stamp.sh.
// Needs the site at localhost:8765 (python3 -m http.server 8765) and Chrome.
// node tools/make_og_images.mjs [only pages whose path contains this]
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { root, ogName } from './page-shell.mjs';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', only = process.argv[2] || '';
const KICKER = { opening: 'Opening guide', traps: 'Opening trap', players: 'How the pros play' };
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'");
mkdirSync(root + 'img/og', { recursive: true });
let n = 0;
for (const dir of Object.keys(KICKER)) for (const f of readdirSync(root + dir).filter((x) => x.endsWith('.html'))) {
  const path = `${dir}/${f === 'index.html' ? '' : f}`;
  if (only && !path.includes(only)) continue;
  const html = readFileSync(`${root}${dir}/${f}`, 'utf8');
  if (html.includes('data-variation')) continue; // 242 variation pages share og.png
  const get = (re) => unesc((html.match(re) || [])[1] || '');
  const moves = get(/data-moves="([^"]*)"/), slip = get(/data-slip="(-?\d+)"/), side = get(/data-side="([wb])"/) || 'w';
  const shown = dir === 'traps' && slip ? moves.split(' ').slice(0, Number(slip) + 1).join(' ') : moves; // a trap at its slip
  // A trap: what it wins; an opening guide: its moves (the lead's numbers change monthly); a player: the lead.
  const win = html.match(/<p>(White|Black) gets ([^<]*)\.<\/p>/), lead = get(/class="trap-lead">([\s\S]*?)<\/p>/).replace(/<[^>]+>/g, '');
  const numbered = moves.split(' ').map((m, i) => (i % 2 ? '' : `${i / 2 + 1}.`) + m).join(' ');
  const text = win ? (win[2] === 'mate' ? `${win[1]} mates.` : `${win[1]} wins ${unesc(win[2])}.`) : dir === 'opening' && moves ? numbered : lead, sub = text.length > 120 ? text.slice(0, text.lastIndexOf(' ', 115)).replace(/[.,:;]$/, '') + '…' : text;
  const q = new URLSearchParams({ k: KICKER[dir], t: get(/<h1>([^<]*)<\/h1>/), s: sub, m: shown, side });
  execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--window-size=1200,630', '--virtual-time-budget=6000', `--screenshot=${root}${ogName(path)}`, `${process.env.OG_BASE || 'http://localhost:8765'}/tools/og-card.html?${q}`], { stdio: 'ignore' });
  // Traps also get a 1080x1350 picture for the daily Instagram post (tools/instagram_post.mjs).
  if (dir === 'traps' && slip) { mkdirSync(root + 'img/ig', { recursive: true }); execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--window-size=1080,1350', '--virtual-time-budget=6000', `--screenshot=${root}${ogName(path).replace('img/og/', 'img/ig/')}`, `${process.env.OG_BASE || 'http://localhost:8765'}/tools/og-card.html?${q}&ig=1`], { stdio: 'ignore' }); }
  n++;
}
console.log(`share pictures: ${n}`);
