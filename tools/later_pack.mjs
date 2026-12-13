// A month of Instagram + TikTok posts for Later (later.com), which publishes them: node tools/later_pack.mjs [days] [first YYYY-MM-DD]
// writes later-pack.json (not committed): per day the morning trap picture and the evening trap video, with captions,
// taken from the bot's own scripts (DRY_RUN) so the text matches what the bot would post.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { root } from './page-shell.mjs';

const days = +process.argv[2] || 30, first = process.argv[3] ? Date.parse(process.argv[3]) / 864e5 : Math.floor(Date.now() / 864e5) + 1;
const run = (s, day) => execFileSync('node', [`tools/${s}_post.mjs`], { cwd: root, env: { ...process.env, DRY_RUN: '1', DAY: String(day) } }).toString().trim();
const html = await (await fetch('https://chesslabs.gg/traps/daily.html')).text();
const traps = JSON.parse(html.match(/id="daily-data">([\s\S]*?)<\/script>/)[1]), posts = [];
for (let d = first; d < first + days; d++) {
  const date = new Date(d * 864e5).toISOString().slice(0, 10), [video, ...cap] = run('video', d).split('\n');
  posts.push({ date, time: '10:00', kind: 'instagram image', file: `${root}img/ig/traps-${traps[d % traps.length].slug}.png`, caption: run('instagram', d) });
  posts.push({ date, time: '18:00', kind: 'instagram reel + tiktok', file: `${root}videos/${video.trim()}`, caption: cap.join('\n').trim() });
}
writeFileSync(root + 'later-pack.json', JSON.stringify(posts, null, 1));
console.log('later-pack.json', posts.length, 'posts from', posts[0].date, 'to', posts.at(-1).date);
