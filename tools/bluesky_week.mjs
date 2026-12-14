import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
// Monday's Bluesky post: the pros' last week from week.json (supabase/functions/pros), as a card (tools/post-card.html)
// and a short text. Run by .github/workflows/bluesky.yml. Needs Chrome (CHROME), BSKY_HANDLE and BSKY_APP_PASSWORD.
// DRY_RUN=1 renders the card to OUT (default week.png) and prints the text.
const API = 'https://bsky.social/xrpc', { BSKY_HANDLE: handle, BSKY_APP_PASSWORD: password, DRY_RUN } = process.env;
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', OUT = process.env.OUT || 'week.png';
const w = await (await fetch('https://duhlvhjtxoofgnjegspa.supabase.co/storage/v1/object/public/pros/week.json')).json();
const p = w.pick.pro, v = w.pick.vip, short = (n) => n.split(' ').at(-1);
const day = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const mon = Date.parse(w.pick.week), dates = `${day(mon - 7 * 864e5)} – ${day(mon - 864e5)}`;
const top = w.people.filter((r) => r.blitz && r.blitzGames >= 5).sort((a, b) => b.blitz - a.blitz).slice(0, 5);
console.assert(p && top.length, 'bluesky_week: week.json has no pick or no blitz ratings');
const sign = (n) => (n > 0 ? '+' : '') + n;
const d = { kind: 'week', dates, title: 'Player of the week', who: p.who, why: `${sign(p.change)} in ${p.speed} · ${p.rating} · ${p.speedGames} games`, rows: top.map((r) => [r.who, r.blitz, r.change]) };
execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--window-size=1080,1350', '--virtual-time-budget=8000', '--allow-file-access-from-files', `--screenshot=${OUT}`,
  `file://${new URL('post-card.html', import.meta.url).pathname}?${new URLSearchParams({ d: JSON.stringify(d) })}`], { stdio: 'ignore' });
const link = 'chesslabs.gg/stars', tags = ['chess'];
const text = `This week in pro chess (${dates})\n\nPlayer of the week: ${p.who}, ${sign(p.change)} in ${p.speed} over ${p.speedGames} games.${v ? `\nStreamer of the week: ${v.who}, ${sign(v.change)} in ${v.speed}.` : ''}\n\nTop blitz: ${top.slice(0, 3).map((r) => `${short(r.who)} ${r.blitz}`).join(', ')}\n\n${link} ${tags.map((x) => '#' + x).join(' ')}`;
const bytes = (s) => Buffer.byteLength(s), at = (s) => { const i = text.lastIndexOf(s); return { byteStart: bytes(text.slice(0, i)), byteEnd: bytes(text.slice(0, i)) + bytes(s) }; };
const facets = [{ index: at(link), features: [{ $type: 'app.bsky.richtext.facet#link', uri: 'https://' + link + '?ref=bsky' }] },
  ...tags.map((x) => ({ index: at('#' + x), features: [{ $type: 'app.bsky.richtext.facet#tag', tag: x }] }))];
console.assert(text.length <= 300, 'Bluesky posts are at most 300 characters');
console.log(text);
if (DRY_RUN) process.exit(0);
if (!handle || !password) { console.log('No BSKY_HANDLE / BSKY_APP_PASSWORD secret: nothing posted.'); process.exit(0); }
async function xrpc(method, body, token, type = 'application/json') {
  const r = await fetch(`${API}/${method}`, { method: 'POST', headers: { 'Content-Type': type, ...(token && { Authorization: `Bearer ${token}` }) }, body: type === 'application/json' ? JSON.stringify(body) : body });
  if (!r.ok) throw new Error(`${method}: ${r.status} ${await r.text()}`);
  return r.json();
}
const s = await xrpc('com.atproto.server.createSession', { identifier: handle, password });
const { blob } = await xrpc('com.atproto.repo.uploadBlob', readFileSync(OUT), s.accessJwt, 'image/png');
const alt = `This week in pro chess, ${dates}. Player of the week: ${d.who}, ${d.why}. Top blitz ratings: ${top.map((r) => `${r.who} ${r.blitz} (${sign(r.change)})`).join(', ')}.`;
const record = { $type: 'app.bsky.feed.post', text, facets, langs: ['en'], createdAt: new Date().toISOString(),
  embed: { $type: 'app.bsky.embed.images', images: [{ image: blob, alt, aspectRatio: { width: 1080, height: 1350 } }] } };
const out = await xrpc('com.atproto.repo.createRecord', { repo: s.did, collection: 'app.bsky.feed.post', record }, s.accessJwt);
console.log('Posted', out.uri);
