// What the daily posts will say, day by day: node tools/preview_posts.mjs [days] writes marketing-preview.html
// (not committed). Runs each post script with DRY_RUN=1 and DAY set, so it shows exactly what they would post.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { root, esc } from './page-shell.mjs';

const days = +process.argv[2] || 29, today = Math.floor(Date.now() / 864e5) + (new Date().getUTCHours() >= 9 ? 1 : 0);
const run = (s, day) => execFileSync('node', [`tools/${s}_post.mjs`], { cwd: root, env: { ...process.env, DRY_RUN: '1', DAY: String(day) } }).toString().trim();
const html = await (await fetch('https://chesslabs.gg/traps/daily.html')).text();
const traps = JSON.parse(html.match(/id="daily-data">([\s\S]*?)<\/script>/)[1]), rows = [];
for (let d = today; d < today + days; d++) {
  const date = new Date(d * 864e5).toISOString().slice(0, 10);
  const bsky = run('bluesky', d), memes = ['', '1'].map((EVENING) => execFileSync('node', ['tools/instagram_meme.mjs'], { cwd: root, env: { ...process.env, DRY_RUN: '1', DAY: String(d), EVENING } }).toString().trim().split('\n')), ig = run('instagram', d), [file, ...cap] = run('video', d).split('\n');
  const t = traps[d % traps.length];
  rows.push(`<section><h2>${date} </h2><div class="cols">
  <div><h3>Morgon kl 10: Bluesky</h3><img src="https://chesslabs.gg/img/og/traps-${t.slug}.png" alt=""><pre>${esc(bsky)}</pre></div>
  <div><h3>Morgon kl 10: Instagram</h3><img src="https://chesslabs.gg/img/og/traps-${t.slug}.png" alt=""><pre>${esc(ig)}</pre></div>
  ${memes.map(([file, ...cap], i) => `<div><h3>${i ? 'Kväll kl 18' : 'Eftermiddag kl 14'}: meme, Bluesky + story${i ? '' : ' + Instagram'}</h3><img src="img/memes/${file.trim()}" alt=""><pre>${esc(cap.join('\n').trim())}</pre></div>`).join('')}
  <div><h3>Kväll kl 18: Reels + TikTok</h3><video src="videos/${file}" controls preload="none" muted></video><pre>${esc(cap.join('\n').trim())}</pre></div>
</div></section>`);
}
writeFileSync(root + 'marketing-preview.html', `<!doctype html><meta charset="utf-8"><title>Kommande inlägg</title>
<style>body{font:15px/1.45 system-ui;background:#141414;color:#eee;margin:0;padding:24px max(16px,4vw)}h1{margin:0 0 4px}section{border-top:1px solid #333;padding:20px 0}
h2{margin:0 0 12px;font-size:18px}small{color:#999;font-weight:400}.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px}
h3{margin:0 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:#ff6a2f}img{width:100%;border-radius:8px}video{width:180px;border-radius:8px;display:block}
pre{white-space:pre-wrap;font:inherit;background:#1f1f1f;padding:12px;border-radius:8px;margin:8px 0 0}</style>
<h1>Kommande inlägg</h1><p>${days} dagar framåt. Bilderna roterar genom alla ${traps.length} fällor, videorna genom alla 10.</p>
${rows.join('\n')}`);
console.log('marketing-preview.html', rows.length, 'days');
