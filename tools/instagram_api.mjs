// Publishes one picture through the Instagram Graph API (needs a Business or Creator account). Used by instagram_post.mjs and instagram_meme.mjs.
// Needs IG_USER_ID and IG_TOKEN (a long-lived token with instagram_content_publish).
const { IG_USER_ID: user, IG_TOKEN: token } = process.env;
// Instagram-login tokens (IG…) go to graph.instagram.com and last 60 days; system-user tokens (EA…) go to graph.facebook.com and never expire.
const API = `https://graph.${token?.startsWith('IG') ? 'instagram' : 'facebook'}.com/v21.0`;
async function call(path, params, method = 'POST') {
  const q = new URLSearchParams({ ...params, access_token: token });
  const r = await fetch(`${API}/${path}${method === 'GET' ? `?${q}` : ''}`, { method, ...(method === 'POST' && { body: q }) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(`${path}: ${r.status} ${JSON.stringify(j.error || j)}`);
  return j;
}
export function ready() {
  if (!user || !token) console.log('No IG_USER_ID / IG_TOKEN secret yet: nothing posted (MARKETING-SETUP.md, step 2).');
  return user && token;
}
// Tokens from Instagram login last 60 days; refreshing every day keeps this one alive.
// shortcut: if Instagram ever returns a different token string, the IG_TOKEN secret has to be replaced by hand.
export async function refresh() {
  if (!token.startsWith('IG')) return;
  const fresh = await (await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${token}`)).json();
  if (fresh.access_token && fresh.access_token !== token) console.log('::warning::Instagram returned a new token: put it in the IG_TOKEN secret (MARKETING-SETUP.md, step 2).');
}
export async function publish(params) {
  const { id } = await call(`${user}/media`, params);
  for (let i = 0, s = ''; s !== 'FINISHED'; i++) { // Instagram fetches the picture first
    ({ status_code: s } = await call(id, { fields: 'status_code' }, 'GET'));
    if (s === 'ERROR' || s === 'EXPIRED' || i > 20) throw new Error(`picture not accepted: ${s}`);
    if (s !== 'FINISHED') await new Promise((r) => setTimeout(r, 3000));
  }
  const out = await call(`${user}/media_publish`, { creation_id: id });
  console.log('Posted', out.id);
}
