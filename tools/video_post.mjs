// Posts one trap video a day (videos/*.mp4, made by make_trap_videos.mjs) as an Instagram Reel and a TikTok.
// The videos take turns: day number modulo how many there are. Run daily by .github/workflows/bluesky.yml.
// Setup, step by step: MARKETING-SETUP.md. DRY_RUN=1 only prints. A platform without its secrets is skipped.
import { readdirSync, readFileSync } from 'node:fs';
const SITE = 'https://chesslabs.gg';
const { IG_USER_ID, IG_TOKEN, TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET, TIKTOK_REFRESH_TOKEN, DRY_RUN } = process.env;

const files = readdirSync(new URL('../videos/', import.meta.url)).filter((f) => f.endsWith('.mp4')).sort();
const file = files[(+process.env.DAY || Math.floor(Date.now() / 864e5)) % files.length], slug = file.replace(/\.mp4$/, '');
const html = await (await fetch(`${SITE}/traps/daily.html`)).text();
const t = JSON.parse(html.match(/id="daily-data">([\s\S]*?)<\/script>/)[1]).find((x) => x.slug === slug || x.slug === `${slug}-trap`); // make_trap_videos names files after the trap, pages add -trap
if (!t) throw new Error(`videos/${file} has no trap called ${slug} on the site`);
const me = t.side === 'w' ? 'White' : 'Black';
const tags = '#chess #chesstok #chesstraps #chessopenings #chesstactics #chesspuzzle';
const caption = `The ${t.name}. It gives ${me} ${t.win.split(':')[0]}. ${t.note}\n\nPlay it yourself on the board: chesslabs.gg/traps/${slug}\n\n${tags}`;
const video_url = `${SITE}/videos/${file}`;
console.log(file, '\n' + caption);
if (DRY_RUN) process.exit(0);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function json(r, what) { const j = await r.json(); if (!r.ok || j.error?.code && j.error.code !== 'ok' || j.error?.message) throw new Error(`${what}: ${r.status} ${JSON.stringify(j.error || j)}`); return j; }
let failed = 0;

// Instagram Reel: make a container from the public video URL, wait until Instagram has fetched it, publish.
if (IG_USER_ID && IG_TOKEN) try {
  const G = `https://graph.${IG_TOKEN.startsWith('IG') ? 'instagram' : 'facebook'}.com/v21.0`, post = (path, p) => fetch(`${G}/${path}`, { method: 'POST', body: new URLSearchParams({ ...p, access_token: IG_TOKEN }) }).then((r) => json(r, path));
  const { id } = await post(`${IG_USER_ID}/media`, { media_type: 'REELS', video_url, caption, share_to_feed: 'true' });
  for (let i = 0; i < 60; i++) {
    const { status_code } = await json(await fetch(`${G}/${id}?fields=status_code&access_token=${IG_TOKEN}`), 'reel status');
    if (status_code === 'FINISHED') break;
    if (status_code === 'ERROR') throw new Error('Instagram could not process the video');
    await sleep(5000);
  }
  console.log('Instagram Reel posted', (await post(`${IG_USER_ID}/media_publish`, { creation_id: id })).id);
} catch (e) { failed++; console.error('Instagram:', e.message); }
else console.log('Instagram: no IG_USER_ID / IG_TOKEN secret yet, skipped (MARKETING-SETUP.md, step 2).');

// TikTok: a fresh access token from the refresh token, then upload the file in one chunk.
if (TIKTOK_CLIENT_KEY && TIKTOK_CLIENT_SECRET && TIKTOK_REFRESH_TOKEN) try {
  const T = 'https://open.tiktokapis.com/v2';
  const tok = await json(await fetch(`${T}/oauth/token/`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_key: TIKTOK_CLIENT_KEY, client_secret: TIKTOK_CLIENT_SECRET, grant_type: 'refresh_token', refresh_token: TIKTOK_REFRESH_TOKEN }) }), 'tiktok token');
  // shortcut: the refresh token lasts a year; if TikTok hands out a new one, the secret has to be updated by hand.
  if (tok.refresh_token && tok.refresh_token !== TIKTOK_REFRESH_TOKEN) console.log('::warning::TikTok gave a new refresh token: put it in the TIKTOK_REFRESH_TOKEN secret (MARKETING-SETUP.md, step 3).');
  const auth = { Authorization: `Bearer ${tok.access_token}`, 'Content-Type': 'application/json; charset=UTF-8' };
  const info = (await json(await fetch(`${T}/post/publish/creator_info/query/`, { method: 'POST', headers: auth }), 'tiktok creator info')).data;
  const video = readFileSync(new URL(`../videos/${file}`, import.meta.url)), size = video.length;
  const start = async (privacy_level) => (await json(await fetch(`${T}/post/publish/video/init/`, { method: 'POST', headers: auth, body: JSON.stringify({
    post_info: { title: caption.slice(0, 2200), privacy_level, disable_comment: false, disable_duet: false, disable_stitch: false },
    source_info: { source: 'FILE_UPLOAD', video_size: size, chunk_size: size, total_chunk_count: 1 },
  }) }), 'tiktok init')).data;
  // Until TikTok has audited the app, only private posts (SELF_ONLY) are allowed: try public, fall back to private.
  let privacy_level = info.privacy_level_options.includes('PUBLIC_TO_EVERYONE') ? 'PUBLIC_TO_EVERYONE' : 'SELF_ONLY', init;
  try { init = await start(privacy_level); } catch (e) {
    if (!/unaudited/.test(e.message) || privacy_level === 'SELF_ONLY') throw e;
    init = await start(privacy_level = 'SELF_ONLY');
  }
  const up = await fetch(init.upload_url, { method: 'PUT', headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(size), 'Content-Range': `bytes 0-${size - 1}/${size}` }, body: video });
  if (!up.ok) throw new Error(`tiktok upload: ${up.status} ${await up.text()}`);
  console.log(`TikTok posted (${privacy_level})`, init.publish_id);
  if (privacy_level !== 'PUBLIC_TO_EVERYONE') console.log('::warning::TikTok posts are private until the app passes TikTok\'s audit (MARKETING-SETUP.md, step 3).');
} catch (e) { failed++; console.error('TikTok:', e.message); }
else console.log('TikTok: no TIKTOK_* secrets yet, skipped (MARKETING-SETUP.md, step 3).');

process.exit(failed ? 1 : 0);
