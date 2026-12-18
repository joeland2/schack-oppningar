// Static pages for search engines, one per known player with a card (players/<name>.html) and an index
// (players/index.html): their play style, skills and openings from data/pro-cards.json, each account
// they play on, and a link to the live profile. People search "Magnus Carlsen play style"; the page
// answers and offers their own card. Run by stamp.sh.
// While PUBLISH is false the pages carry noindex, are linked from nowhere and stay out of the sitemap,
// so they can be looked over at chesslabs.gg/players/ before search engines see them.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { root, SITE, esc, slug, head, foot, styleTexts } from './page-shell.mjs';
import { PEOPLE } from '../pros.js';
import { PLAYER_LINKS, linkList, checkLinks } from './creators.mjs';

const PUBLISH = true;
// No present-tense "plays like" page for a player who has died (Naroditsky, 2025).
const SKIP = new Set(['Daniel Naroditsky']);
const cards = JSON.parse(readFileSync(root + 'data/pro-cards.json', 'utf8'));
const SKILLS = ['Attack', 'Defense', 'Early game', 'Late game', 'Accuracy', 'Speed'];
// One person, all their accounts with a card, the one with most games first.
const people = new Map();
for (const [acct, who] of PEOPLE) {
  const c = cards.find((x) => x.name.toLowerCase() === acct.toLowerCase());
  if (!c) continue;
  const name = who.replace(/^(GM|IM|FM|WGM|WIM|NM|CM)\s+/, ''), p = people.get(name) || { name, title: who, accts: [] };
  p.accts.push(c); people.set(name, p);
}
const list = [...people.values()].filter((p) => !SKIP.has(p.name)).map((p) => ({ ...p, slug: slug(p.name), accts: p.accts.sort((a, b) => b.games - a.games) }));
console.assert(new Set(list.map((p) => p.slug)).size === list.length, 'player pages: unique slugs');
const site = (a) => (a.name.startsWith('cc:') ? 'Chess.com' : 'Lichess');
const nick = (a) => a.name.replace(/^cc:/, '');
const style = (a) => `${a.style || 'All-rounder'}${a.strength ? ` + ${a.strength}` : ''}`;
checkLinks(PLAYER_LINKS, list.map((p) => p.slug));
const pct = (x) => `${Math.round(x * 100)}%`;
// What the card's style and strength mean, from the playstyles page's own texts: how it is read, what it wins with, where it is weak.
const { STYLES, STRENGTHS, SIDES } = styleTexts(), HOW = Object.fromEntries([...STYLES, ...STRENGTHS].map(([n, how]) => [n, how]));
function means(a) {
  const names = [a.style, a.strength].filter((n) => HOW[n]);
  if (!names.length) return '';
  return `\n    <section class="pl-means"><h2 class="cr-h">What that means</h2><dl>${names.map((n) => `
      <div><dt><a href="playstyles.html#${slug(n)}">${esc(n)}</a></dt><dd><p>${esc(HOW[n])}</p>${SIDES[n] ? `<p><b>Strong at:</b> ${esc(SIDES[n][0])}</p><p><b>Weak spot:</b> ${esc(SIDES[n][1])}</p>` : ''}</dd></div>`).join('')}
    </dl></section>`;
}

const live = (a) => `profile.html?u=${encodeURIComponent(a.name)}`;
// Up to four players who share the card's style, the closest overall first: more to read, and links between the pages.
function alike(p) {
  const a = p.accts[0], near = list.filter((q) => q !== p && q.accts[0].style === a.style).sort((x, y) => Math.abs(x.accts[0].overall - a.overall) - Math.abs(y.accts[0].overall - a.overall)).slice(0, 4);
  return near.length ? `<section class="pl-alike"><h2 class="cr-h">Others who play like ${/^[AEIOU]/.test(a.style || 'A') ? 'an' : 'a'} ${esc(a.style || 'All-rounder')}</h2><ul class="pl-cards">${near.map((q) => `<li><a href="players/${q.slug}.html" aria-label="${esc(q.name)}: ${esc(style(q.accts[0]))}, overall ${q.accts[0].overall}">${card(q)}</a></li>`).join('')}</ul></section>` : '';
}
function acctHtml(a) {
  const side = (s) => (a.openings || []).filter((o) => o.side === s).slice(0, 5);
  const ops = (s) => side(s).length ? `<ul class="pl-ops">${side(s).map((o) => `<li><span>${esc(o.fam)}</span><small>${o.n} games · scores ${pct(o.score)}</small></li>`).join('')}</ul>` : '<p class="info">Too few games to say.</p>';
  return `<section class="pl-acct">
      <h2>${esc(nick(a))} <small>${site(a)} · ${a.rating} ${a.speed} · ${a.games} games read</small></h2>
      <p class="pl-style"><b>${esc(style(a))}</b> · overall ${a.overall}</p>
      <ul class="pl-skills">${SKILLS.map((k) => `<li><span>${k}</span><i style="--v:${a.skills?.[k] ?? 0}%"></i><b>${a.skills?.[k] ?? '–'}</b></li>`).join('')}</ul>
      <div class="pl-two"><div><h3>As White</h3>${ops('w')}</div><div><h3>As Black</h3>${ops('b')}</div></div>
      <p><a class="cta" href="${live(a)}">See ${esc(nick(a))}'s live profile</a></p>
    </section>`;
}
// The player card as on the site (profile.js playerCard): colour by rating, overall, type, the six skills as bars.
const TIERS = [[0, '#858a91'], [800, '#3f9a4e'], [1100, '#1aa3a8'], [1400, '#3a74d0'], [1700, '#8a4fd0'], [2000, '#e2711c'], [2300, '#d63a3a'], [2600, '#a8122a'], [2900, '#d4a017']];
const band = (r) => TIERS.findLast(([at]) => (r || 1500) >= at)[1];
const ABBR = { Attack: 'ATK', Defense: 'DEF', 'Early game': 'EARLY', 'Late game': 'LATE', Accuracy: 'ACC', Speed: 'SPD' };
function card(p) {
  const a = p.accts[0], pc = (a.piece || 'n').toUpperCase();
  return `<div class="pf-pcard" style="--band:${band(a.rating)}" aria-hidden="true">
      <div class="pf-pcard-top"><div><b class="pf-ovr">${a.overall}</b><span class="pf-pos">${esc(a.style || 'All-rounder')}</span>${a.strength ? `<span class="pf-str">+ ${esc(a.strength)}</span>` : ''}</div>
        <div class="pf-pcard-side"><img class="pf-pcard-piece ink-on-light" src="pieces/b${pc}.svg" alt=""><img class="pf-pcard-piece ink-on-dark" src="pieces/w${pc}.svg" alt=""><span class="pf-pcard-rating">${a.rating} <small>${a.speed}</small></span><span class="pf-pcard-site">${site(a)}</span></div></div>
      <p class="pf-pcard-name">${esc(p.name)}</p>
      <div class="pf-pcard-bars">${SKILLS.map((k) => `<div><span>${ABBR[k]}</span><i style="--v:${a.skills?.[k] ?? 0}%"></i><b>${a.skills?.[k] ?? '–'}</b></div>`).join('')}</div>
    </div>`;
}
function playerPage(p) {
  const a = p.accts[0];
  const title = `${p.name}'s chess style: ${style(a)} · Chess Labs`;
  const desc = `How ${p.title} plays, read from ${a.games} ${a.speed} games on ${site(a)}: ${/^[AEIOU]/.test(style(a)) ? "an" : "a"} ${style(a)}, overall ${a.overall}, with ${SKILLS.filter((k) => a.skills?.[k] != null).map((k) => `${k.toLowerCase()} ${a.skills[k]}`).join(', ')}. And the openings they choose.`;
  const ld = { '@context': 'https://schema.org', '@type': 'ProfilePage', name: title, description: desc, url: `${SITE}/players/${p.slug}`, mainEntity: { '@type': 'Person', name: p.name } };
  return head(title, desc, `players/${p.slug}.html`, PUBLISH) + `  <main class="wrap trap-page pl-page">
    <p class="trap-crumbs"><a href="players/">Players</a></p>
    <div class="pl-hero"><div>
    <h1>${esc(p.name)}'s chess style</h1>
    <p class="trap-lead">${esc(p.title)} plays like ${/^[AEIOU]/.test(style(a)) ? "an" : "a"} <b>${esc(style(a))}</b>, read from their last ${a.games} rated ${a.speed} games on ${site(a)}.${p.accts.length > 1 ? ` They play on ${p.accts.length} accounts; each is read on its own.` : ''}</p>
    <p class="pl-live">${p.accts.map((x, i) => `<a class="cta${i ? ' ghost' : ''}" href="${live(x)}">Live profile: ${esc(nick(x))} <small>${site(x)}</small></a>`).join('')}</p>
    </div><a class="pl-hero-card" href="${live(a)}" aria-label="${esc(p.name)}'s live profile">${card(p)}</a></div>${means(a)}${PLAYER_LINKS[p.slug] ? `\n    <h2 class="cr-h">Watch and listen</h2>${linkList(PLAYER_LINKS[p.slug])}` : ''}
    ${p.accts.map(acctHtml).join('\n    ')}
    ${alike(p)}
    <section class="pl-you"><h2>What is your chess style?</h2><p>Chess Labs reads your last games on Lichess or Chess.com and draws your card: your style, your skills and the openings you choose. It takes a minute.</p><p><a class="cta" href="profile.html">Get your own card</a></p></section>
    <script type="application/ld+json">${JSON.stringify(ld)}</script>
  </main>
` + foot;
}
function indexPage() {
  const title = 'How the best chess players play: their styles and openings · Chess Labs';
  const desc = `The play styles of ${list.length} top players and streamers, from Magnus Carlsen on: their skills and the openings they choose, read from their own games.`;
  return head(title, desc, 'players/', PUBLISH) + `  <main class="wrap trap-page">
    <h1>How the best players play</h1>
    <p class="trap-lead">Each card is read from the player's own recent games: their style, their skills and the openings they choose.</p>
    <ul class="pl-cards">${list.map((p) => `<li><a href="players/${p.slug}.html" aria-label="${esc(p.name)}: ${esc(style(p.accts[0]))}, overall ${p.accts[0].overall}">${card(p)}</a></li>`).join('')}</ul>
  </main>
` + foot;
}

mkdirSync(root + 'players', { recursive: true });
for (const p of list) writeFileSync(`${root}players/${p.slug}.html`, playerPage(p));
writeFileSync(root + 'players/index.html', indexPage());
if (PUBLISH) {
  const sm = root + 'sitemap.xml', urls = readFileSync(sm, 'utf8').match(/<loc>[^<]+<\/loc>/g).map((x) => x.slice(5, -6)).filter((u) => !u.includes('/players/'));
  const all = [...urls, `${SITE}/players/`, ...list.map((p) => `${SITE}/players/${p.slug}.html`)];
  writeFileSync(sm, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...new Set(all.map((u) => u.replace(/\.html$/, '')))].map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
}
console.log(`player pages: ${list.length}${PUBLISH ? '' : ' (noindex, not in the sitemap)'}`);
