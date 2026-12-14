// The nine chess styles as posts for Later, one picture and caption each, after the month in later_pack.mjs:
// node tools/style_pack.mjs [first YYYY-MM-DD]   (needs Chrome) -> later-pack/style-*.png and styles.json
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { root } from './page-shell.mjs';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', out = root + 'later-pack/';
const first = process.argv[2] ? Date.parse(process.argv[2]) / 864e5 : Date.parse('2027-01-13') / 864e5;
mkdirSync(out, { recursive: true });
// shortcut: the style texts are read out of the site's own source by slicing, so a reshuffle there breaks this; move them to a shared module if it does
const block = (file, start, end) => { const s = readFileSync(root + file, 'utf8'), i = s.indexOf(start); return s.slice(i + start.length - 1, s.indexOf(end, i) + end.length); };
const icons = readFileSync(root + 'playstyles.js', 'utf8').match(/^const SWORD = .*$/m)[0];
const STYLES = new Function(`${icons} return ${block('playstyles.js', 'const STYLES = [', '\n];')}`)();
const SIDES = new Function(`return ${block('playstyles.js', 'const SIDES = {', '\n};')}`)();
const ABOUT = new Function(`return ${block('profile.js', 'const TYPE_ABOUT = {', '\n};')}`)();
console.assert(STYLES.length === 9 && SIDES.Striker && ABOUT.Striker, 'style_pack: texts not found');
const first1 = (t) => t.split(/(?<=\.)\s/)[0];
const TONES = ['dark', 'cream', 'orange', 'green'];
const posts = STYLES.map(([name, how, icon], n) => {
  const [good, watch, vs] = SIDES[name], a = /^[aeiou]/i.test(name) ? 'an' : 'a', slug = name.toLowerCase().replace(/\W+/g, '-'), file = `style-${slug}.png`;
  const d = { kind: 'style', a, tone: TONES[n % 4], n: n + 1, of: STYLES.length, name, icon, about: ABOUT[name], good: first1(good), watch: first1(watch) };
  execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--window-size=1080,1350', '--virtual-time-budget=8000', '--allow-file-access-from-files', `--screenshot=${out}${file}`, `file://${root}tools/post-card.html?${new URLSearchParams({ d: JSON.stringify(d) })}`], { stdio: 'ignore' });
  return { date: new Date((first + n) * 864e5).toISOString().slice(0, 10), kind: 'style', file: out + file,
    caption: `Are you ${a} ${name}? ${ABOUT[name]}\n\nStrong at: ${good}\nWatch out for: ${watch}\nHardest time against: ${vs} players.\n\nHow we spot it in your games: ${how}\n\nFind your chess style from your own Lichess or Chess.com games, free: link in bio (chesslabs.gg/playstyles).\n\n#chess #chesstok #chessplayer #chesstips #chessgame #schack #${slug.replace(/-/g, '')}` };
});
writeFileSync(out + 'styles.json', JSON.stringify(posts, null, 1));
console.log(posts.map((p) => `${p.date} ${p.file.split('/').pop()}`).join('\n'));
