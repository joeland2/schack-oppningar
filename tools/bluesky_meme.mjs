import { readFileSync } from 'node:fs';
// Posts one chess meme a day to Bluesky, in turn, from img/memes (made by tools/meme_pack.mjs). Run by .github/workflows/bluesky.yml.
// Needs BSKY_HANDLE and BSKY_APP_PASSWORD. DRY_RUN=1 only prints.
const API = 'https://bsky.social/xrpc', { BSKY_HANDLE: handle, BSKY_APP_PASSWORD: password, DRY_RUN } = process.env;
const dir = new URL('../img/memes/', import.meta.url), memes = JSON.parse(readFileSync(new URL('memes.json', dir)));
// Every other day a meme with a picture, the days between one with only text.
const day = +process.env.DAY || Math.floor(Date.now() / 864e5), list = memes.filter((m) => !!m.photo === (day % 2 === 0)), m = list[Math.floor(day / 2) % list.length];
const tags = ['chess', 'chessmemes'], text = `${m.text}\n\nchesslabs.gg\n\n${tags.map((x) => '#' + x).join(' ')}`;
const bytes = (s) => Buffer.byteLength(s), at = (s) => { const i = text.lastIndexOf(s); return { byteStart: bytes(text.slice(0, i)), byteEnd: bytes(text.slice(0, i)) + bytes(s) }; };
const facets = [{ index: at('chesslabs.gg'), features: [{ $type: 'app.bsky.richtext.facet#link', uri: 'https://chesslabs.gg/?ref=bsky' }] },
  ...tags.map((x) => ({ index: at('#' + x), features: [{ $type: 'app.bsky.richtext.facet#tag', tag: x }] }))];
console.assert(text.length <= 300, 'Bluesky posts are at most 300 characters');
console.log(m.file, '\n' + text);
if (DRY_RUN) process.exit(0);
if (!handle || !password) { console.log('No BSKY_HANDLE / BSKY_APP_PASSWORD secret: nothing posted.'); process.exit(0); }
async function xrpc(method, body, token, type = 'application/json') {
  const r = await fetch(`${API}/${method}`, { method: 'POST', headers: { 'Content-Type': type, ...(token && { Authorization: `Bearer ${token}` }) }, body: type === 'application/json' ? JSON.stringify(body) : body });
  if (!r.ok) throw new Error(`${method}: ${r.status} ${await r.text()}`);
  return r.json();
}
const s = await xrpc('com.atproto.server.createSession', { identifier: handle, password });
const { blob } = await xrpc('com.atproto.repo.uploadBlob', readFileSync(new URL(m.file, dir)), s.accessJwt, m.file.endsWith('.jpg') ? 'image/jpeg' : 'image/png');
const record = { $type: 'app.bsky.feed.post', text, facets, langs: ['en'], createdAt: new Date().toISOString(),
  embed: { $type: 'app.bsky.embed.images', images: [{ image: blob, alt: m.text, aspectRatio: { width: 1080, height: 1350 } }] } };
const out = await xrpc('com.atproto.repo.createRecord', { repo: s.did, collection: 'app.bsky.feed.post', record }, s.accessJwt);
console.log('Posted', out.uri);
