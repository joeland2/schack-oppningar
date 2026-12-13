// Posts the trap of the day to Instagram: the trap's share picture with a caption, through the Instagram Graph API
// (content publishing needs a Business or Creator account linked to a Facebook Page). Run daily by bluesky.yml.
// Needs IG_USER_ID and IG_TOKEN (a long-lived token with instagram_content_publish). DRY_RUN=1 only prints.
const SITE = 'https://chesslabs.gg';
const { IG_USER_ID: user, IG_TOKEN: token, DRY_RUN } = process.env;
// Instagram-login tokens (IG…) go to graph.instagram.com and last 60 days; system-user tokens (EA…) go to graph.facebook.com and never expire.
const API = `https://graph.${token?.startsWith('IG') ? 'instagram' : 'facebook'}.com/v21.0`;

const html = await (await fetch(`${SITE}/traps/daily.html`)).text();
const traps = JSON.parse(html.match(/id="daily-data">([\s\S]*?)<\/script>/)[1]);
const t = traps[(+process.env.DAY || Math.floor(Date.now() / 864e5)) % traps.length], moves = t.moves.split(' ');
const me = t.side === 'w' ? 'White' : 'Black', them = t.side === 'w' ? 'Black' : 'White';
const prize = t.win.split(":")[0], goal = prize === "mate" ? "mate" : prize.startsWith("a winning") ? `get ${prize}` : `win ${prize}`;
const slip = `${Math.floor(t.slip / 2) + 1}${t.slip % 2 ? '...' : '.'}${moves[t.slip]}??`;
const image_url = `${SITE}/img/og/traps-${t.slug}.png`;
const caption = `Trap of the day: the ${t.name}. ${them} just played ${slip}\n\n${me} to move and ${goal}. Can you find it? Answer in the comments, then play it on the board: link in bio (chesslabs.gg/traps/daily).\n\n#chess #chesspuzzle #chesstraps #chessopenings #chesstactics #schack`;
console.log(caption);
if (DRY_RUN) process.exit(0);
if (!user || !token) { console.log('No IG_USER_ID / IG_TOKEN secret yet: nothing posted (MARKETING-SETUP.md, step 2).'); process.exit(0); }

async function post(path, params) {
  const r = await fetch(`${API}/${path}`, { method: 'POST', body: new URLSearchParams({ ...params, access_token: token }) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(`${path}: ${r.status} ${JSON.stringify(j.error || j)}`);
  return j;
}
// Tokens from Instagram login last 60 days; refreshing every day keeps this one alive.
// shortcut: if Instagram ever returns a different token string, the IG_TOKEN secret has to be replaced by hand.
if (token.startsWith('IG')) {
const fresh = await (await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${token}`)).json();
if (fresh.access_token && fresh.access_token !== token) console.log('::warning::Instagram returned a new token: put it in the IG_TOKEN secret (MARKETING-SETUP.md, step 2).');
}
const { id } = await post(`${user}/media`, { image_url, caption });
const out = await post(`${user}/media_publish`, { creation_id: id });
console.log('Posted', out.id);
