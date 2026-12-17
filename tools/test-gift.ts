// Gift codes in the supporter function, run against a small stand-in for the database.
// npx -y deno-bin@2 run -A --node-modules-dir=none tools/test-gift.ts
type R = Record<string, unknown>;
const rows: R[] = [];
const match = (r: R, q: URLSearchParams) => [...q].every(([k, v]) => {
  if (['select', 'limit', 'order'].includes(k)) return true;
  if (k === 'or') return r.customer == null || String(r.customer).startsWith('gift:');
  const [op, ...x] = v.split('.'), val = x.join('.');
  return op === 'eq' ? String(r[k]) === val : op === 'like' ? String(r[k] ?? '').startsWith(val.replace(/[%*]$/, '')) : true;
});
const fake = Deno.serve({ port: 8791, onListen() {} }, async (req) => {
  const u = new URL(req.url), one = req.headers.get('accept')?.includes('vnd.pgrst.object');
  if (u.pathname.endsWith('/site_sessions')) { const x = [{ player: token }]; return Response.json(one ? x[0] : x); }
  const hit = rows.filter((r) => match(r, u.searchParams));
  if (req.method === 'HEAD') return new Response(null, { headers: { 'content-range': `*/${hit.length}` } });
  if (req.method === 'GET') return Response.json(one ? hit[0] ?? null : hit);
  if (req.method === 'POST') rows.push(await req.json());
  if (req.method === 'PATCH') { const b = await req.json(); hit.forEach((r) => Object.assign(r, b)); }
  if (req.method === 'DELETE') hit.forEach((r) => rows.splice(rows.indexOf(r), 1));
  return new Response(null, { status: 204 });
});
let token = '';
Deno.env.set('SUPABASE_URL', 'http://localhost:8791'); Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'x');
let handler!: (r: Request) => Promise<Response>;
const serve = Deno.serve;
(Deno as { serve: unknown }).serve = (h: typeof handler) => { handler = h; };
await import('../supabase/functions/supporter/index.ts');
(Deno as { serve: unknown }).serve = serve;
const call = async (who: string, query = '', body?: unknown) => {
  token = who;
  const r = await handler(new Request(`http://x/${query}`, { method: body ? 'POST' : 'GET', headers: who ? { 'x-lichess-token': `cl_${who}` } : {}, body: body && JSON.stringify(body) }));
  return { status: r.status, ...(await r.json()) as R };
};
const eq = (a: unknown, b: unknown, what: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`); };

eq((await call('', '?code', { code: 'FRIENDS' })).status, 401, 'not logged in');
eq((await call('ann', '?code', { code: 'NOPE' })).status, 404, 'unknown code');
eq((await call('ann', '?code', { code: 'constructor' })).status, 404, 'no code from the prototype');
eq((await call('ann', '?code', { code: ' friends ' })).status, 200, 'a code, any case');
const me = await call('ann', '?me');
eq([me.active, me.customer, (me.gift as R).code], [true, false, 'FRIENDS'], 'a supporter, not through Stripe');
eq((await call('ann', '?code', { code: 'FRIENDS' })).status, 409, 'once each');
eq((await call('ann', '', { frame: 'gold' })).frame, 'gold', 'may pick a frame');
rows[0].customer = 'gift:FRIENDS:2020-01-01';
eq((await call('ann', '?me')).active, false, 'over after the last day');
eq((await call('ann', '', { frame: 'ice' })).status, 403, 'no frame after it');
eq(Object.keys(await call('')).filter((k) => k !== 'status').length, 0, 'not on the public list after it');
eq((await call('ann', '?code', { code: 'FRIENDS' })).status, 409, 'not again after it');
rows.push({ player: 'bob', active: true, customer: 'cus_1' });
eq((await call('bob', '?code', { code: 'FRIENDS' })).status, 409, 'a paying supporter keeps the subscription');
eq(rows[1].customer, 'cus_1', 'Stripe customer untouched');
await call('joelandersson', '?admin', { player: 'ann', active: true });
eq([rows[0].active, rows[0].customer], [true, null], 'made a supporter by hand: no end date');
while (rows.length < 110) rows.push({ player: `p${rows.length}`, active: true, customer: 'gift:FRIENDS:2099-01-01' });
eq((await call('cat', '?code', { code: 'FRIENDS' })).status, 410, 'used up');
console.log('gift codes: ok');
await fake.shutdown(); Deno.exit(0);
