import { readFileSync } from 'node:fs';
// Posts the trap of the day to Bluesky: the same trap traps/daily.html shows today (read from the live page),
// with its share picture as the link card. Run daily by .github/workflows/bluesky.yml.
// EVENING=1: the evening post instead, another trap half the list away, linking to its own page.
// Needs BSKY_HANDLE and BSKY_APP_PASSWORD (an app password, not the account password). DRY_RUN=1 only prints.
const SITE = 'https://chesslabs.gg', API = 'https://bsky.social/xrpc';
const { BSKY_HANDLE: handle, BSKY_APP_PASSWORD: password, DRY_RUN, EVENING } = process.env;

const html = await (await fetch(`${SITE}/traps/daily.html`)).text();
const traps = JSON.parse(html.match(/id="daily-data">([\s\S]*?)<\/script>/)[1]);
const day = +process.env.DAY || Math.floor(Date.now() / 864e5), t = traps[(day + (EVENING ? Math.floor(traps.length / 2) : 0)) % traps.length], moves = t.moves.split(' ');
const me = t.side === 'w' ? 'White' : 'Black', them = t.side === 'w' ? 'Black' : 'White';
const prize = t.win.split(":")[0], goal = prize === "mate" ? "mate" : prize.startsWith("a winning") ? `get ${prize}` : `win ${prize}`;
const slip = `${Math.floor(t.slip / 2) + 1}${t.slip % 2 ? '...' : '.'}${moves[t.slip]}??`;
const page = EVENING ? `traps/${t.slug}` : 'traps/daily', link = `${SITE}/${page}?ref=bsky`, short = `chesslabs.gg/${page}`;
const tags = EVENING ? ['chess', 'chessopenings'] : ['chess', 'chesspuzzle'];
const text = (EVENING
  ? `Do you know the ${t.name}? ${them} plays the natural-looking ${slip} and ${me} ${goal.startsWith('get ') ? `gets ${goal.slice(4)}` : `gets to ${goal}`}.\n\nPlay it yourself, move by move: ${short}`
  : `Trap of the day: ${them} just played ${slip}\n\n${me} to move and ${goal}. Can you find it?\n\n${short}`) + `\n\n${tags.map((x) => '#' + x).join(' ')}`;

// Facets point at UTF-8 byte offsets, not string indices.
const bytes = (s) => Buffer.byteLength(s), at = (s) => { const i = text.indexOf(s); return { byteStart: bytes(text.slice(0, i)), byteEnd: bytes(text.slice(0, i)) + bytes(s) }; };
const facets = [
  { index: at(short), features: [{ $type: 'app.bsky.richtext.facet#link', uri: link }] },
  ...tags.map((x) => ({ index: at('#' + x), features: [{ $type: 'app.bsky.richtext.facet#tag', tag: x }] })),
];
console.assert(text.length <= 300, 'Bluesky posts are at most 300 characters');
console.log(text);
if (DRY_RUN) process.exit(0);
if (!handle || !password) { console.log('No BSKY_HANDLE / BSKY_APP_PASSWORD secret yet: nothing posted (MARKETING-SETUP.md, step 1).'); process.exit(0); }

async function xrpc(method, body, token, type = 'application/json') {
  const r = await fetch(`${API}/${method}`, { method: 'POST', headers: { 'Content-Type': type, ...(token && { Authorization: `Bearer ${token}` }) }, body: type === 'application/json' ? JSON.stringify(body) : body });
  if (!r.ok) throw new Error(`${method}: ${r.status} ${await r.text()}`);
  return r.json();
}
const s = await xrpc('com.atproto.server.createSession', { identifier: handle, password });
// The profile gets the picture, name and bio it lacks; whatever is already set stays.
const prof = await fetch(`${API}/com.atproto.repo.getRecord?repo=${s.did}&collection=app.bsky.actor.profile&rkey=self`).then((r) => (r.ok ? r.json() : {}));
if (!prof.value?.avatar || !prof.value?.displayName || !prof.value?.description) {
  const avatar = prof.value?.avatar || (await xrpc('com.atproto.repo.uploadBlob', readFileSync(new URL('../img/avatar.png', import.meta.url)), s.accessJwt, 'image/png')).blob;
  await xrpc('com.atproto.repo.putRecord', { repo: s.did, collection: 'app.bsky.actor.profile', rkey: 'self', record: { ...prof.value, $type: 'app.bsky.actor.profile', avatar,
    displayName: prof.value?.displayName || 'Chess Labs', description: prof.value?.description || 'A chess trap every day. Find the move, then play it on the board.\n\nFree opening trainer, traps and player profiles: chesslabs.gg' } }, s.accessJwt);
  console.log('Profile set: picture, name and bio');
}
let thumb;
const img = await fetch(`${SITE}/img/og/traps-${t.slug}.png`);
if (img.ok) thumb = (await xrpc('com.atproto.repo.uploadBlob', Buffer.from(await img.arrayBuffer()), s.accessJwt, 'image/png')).blob;
const record = {
  $type: 'app.bsky.feed.post', text, facets, langs: ['en'], createdAt: new Date().toISOString(),
  embed: { $type: 'app.bsky.embed.external', external: { uri: link, title: EVENING ? `The ${t.name}` : `Trap of the day: the ${t.name}`, description: EVENING ? `How it works, and play it yourself on the board.` : `${me} to move. Play the punishing move on the board.`, ...(thumb && { thumb }) } },
};
const out = await xrpc('com.atproto.repo.createRecord', { repo: s.did, collection: 'app.bsky.feed.post', record }, s.accessJwt);
console.log('Posted', out.uri);
