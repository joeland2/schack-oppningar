// Static pages for search engines, one per well-known opening (opening/<slug>.html) and an index
// (opening/index.html): how often Lichess blitz players at each rating reach it, how it scores for the
// side that chooses it, the replies they meet, its traps, and a FAQ answered from those numbers.
// From data/explorer-blitz.json (see make_explorer.py) and the named lines in data/[a-e].tsv.
// Run by stamp.sh before make_trap_pages.mjs, so trap pages can link to their opening.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { NAMED_TRAPS } from '../traps.js';
import { root, v, SITE, esc, slug, head, foot } from './page-shell.mjs';

const src = JSON.parse(readFileSync(root + 'data/explorer-blitz.json', 'utf8'));
const B = src.buckets, nb = B.length;
const band = (i) => (i === 0 ? `under ${B[1]}` : i === nb - 1 ? `${B[i]}+` : `${B[i]}–${B[i + 1] - 1}`);
const pad = (a) => [...a, ...Array(nb - a.length).fill(0)]; // trailing zeros are left off in the data
const clean = (s) => s.replace(/[+#?!]/g, '');

// Every named line: name → its shortest move list, and each family (the part of a name before the colon) → all its lines.
const LINES = new Map(), FAMILY = new Map();
for (const f of 'abcde') for (const row of readFileSync(`${root}data/${f}.tsv`, 'utf8').trim().split('\n').slice(1)) {
  const [, name, pgn] = row.split('\t');
  const moves = pgn.replace(/\d+\.\s*/g, '').trim().split(/\s+/).map(clean), fam = name.split(':')[0];
  if (!LINES.has(name) || moves.length < LINES.get(name).length) LINES.set(name, moves);
  FAMILY.set(fam, [...(FAMILY.get(fam) || []), moves]);
}
// Whose choice a family is, as app.js decides it (blacksName there; keep the two in step).
const BLACK_GAMBIT = /^(Englund|Elephant|Latvian|Benko|Duras) Gambit/, BLACK_NAMED = /^(Queen's Indian Accelerated|Slav Indian|Marienbad System|Lasker Simul Special)$/;
const blacksName = (f) => (BLACK_GAMBIT.test(f) ? !/(Accepted|Declined)$/.test(f) : /Countergambit (Accepted|Declined)$/.test(f) ? false : BLACK_NAMED.test(f) || /(Defen[cs]e|Countergambit|Accepted|Declined)$/.test(f));

// Families too broad to be an opening anyone looks up, and the variations people do search for by name.
const BROAD = new Set(["King's Pawn Game", "Queen's Pawn Game", "King's Knight Opening", 'Indian Defense', 'Zukertort Opening', "Van't Kruijs Opening", 'Center Game Accepted']);
const VARIATIONS = {
  'London System': "Queen's Pawn Game: Accelerated London System",
  'Sicilian Najdorf': 'Sicilian Defense: Najdorf Variation',
  'Sicilian Dragon': 'Sicilian Defense: Dragon Variation',
  'Smith-Morra Gambit': 'Sicilian Defense: Smith-Morra Gambit',
  'Alapin Sicilian': 'Sicilian Defense: Alapin Variation',
  'Stafford Gambit': "Petrov's Defense: Stafford Gambit",
  'Fried Liver Attack': 'Italian Game: Two Knights Defense, Fried Liver Attack',
  'Traxler Counterattack': 'Italian Game: Two Knights Defense, Traxler Counterattack',
  'Evans Gambit': 'Italian Game: Evans Gambit',
  'Two Knights Defense': 'Italian Game: Two Knights Defense',
  'Vienna Gambit': 'Vienna Game: Vienna Gambit',
  'Budapest Gambit': 'Indian Defense: Budapest Gambit',
  "King's Indian Defense": "King's Indian Defense",
  "Queen's Gambit Declined": "Queen's Gambit Declined",
};
const MIN_GAMES = 15000, MIN_VARIATION = 3000;

const nodeAt = (moves) => {
  let n = src.tree;
  for (const m of moves) { n = n.length > 3 && n[3] ? n[3][m] : null; if (!n) return null; }
  return n;
};
const ROOT = pad(src.tree[0]);
// Games, and the chooser's score (wins plus half the draws), summed over the given rating groups.
const sum = (n, idx, side) => {
  const [g, w, d] = [0, 1, 2].map((k) => idx.reduce((a, i) => a + pad(n[k])[i], 0));
  return { g, s: g ? (side === 'w' ? w + d / 2 : g - w - d / 2) / g : null };
};
const pct = (x, dp = 0) => `${(100 * x).toFixed(dp)}%`;
const numbered = (moves) => moves.map((m, i) => (i % 2 ? m : `${i / 2 + 1}.${m}`)).join(' ');
const sanAt = (m, ply) => (ply % 2 ? `${(ply + 1) / 2}…${m}` : `${ply / 2 + 1}.${m}`);
const fmt = (n) => n.toLocaleString('en-US');
const GROUPS = [['Under 1200', [0, 1]], ['1200–1799', [2, 3, 4]], ['1800 and up', [5, 6, 7, 8]]];
const trapSlug = (t) => slug(t.name.endsWith('Trap') || t.name.endsWith('Mate') ? t.name : `${t.name} trap`);

const games0 = (m) => { const n = nodeAt(m); return n ? n[0].reduce((a, b) => a + b, 0) : 0; };
// A family starts at its most played named line (the shortest can be a rare side line); a variation at its own line.
const picks = [
  ...Object.entries(VARIATIONS).filter(([, key]) => !FAMILY.has(key) || key.includes(':')).map(([name, key]) => ({ name, key, family: false, moves: LINES.get(key) })),
  ...[...FAMILY.keys()].filter((k) => !BROAD.has(k)).map((k) => ({ name: k, key: k, family: true, moves: FAMILY.get(k).reduce((a, b) => (games0(b) > games0(a) || (games0(b) === games0(a) && b.length < a.length) ? b : a)) })),
].filter((p, i, a) => p.moves && a.findIndex((x) => x.name === p.name) === i); // a variation wins over a small family of the same name (London System)

const openings = picks.map(({ name, key, family, moves }) => {
  const node = nodeAt(moves);
  if (!node) return null;
  const games = pad(node[0]), total = games.reduce((a, b) => a + b, 0);
  if (total < (family ? MIN_GAMES : MIN_VARIATION)) return null;
  const side = family ? (blacksName(name) ? 'b' : 'w') : moves.length % 2 ? 'w' : 'b';
  const bands = games.map((g, i) => ({ i, g, share: ROOT[i] ? g / ROOT[i] : 0, ...sum(node, [i], side) }));
  const replies = GROUPS.map(([label, idx]) => {
    const all = sum(node, idx, side).g, kids = Object.entries(node[3] || {}).map(([m, n]) => ({ m, ...sum(n, idx, side) })).filter((k) => k.g).sort((a, b) => b.g - a.g).slice(0, 3);
    return { label, all, kids: kids.map((k) => ({ ...k, share: k.g / all })) };
  });
  const traps = NAMED_TRAPS.filter((t) => t.slip >= moves.length && moves.every((m, i) => clean(t.moves[i]) === m));
  return { name, key, moves, side, reply: (moves.length % 2 ? 'b' : 'w') !== side, total, bands, replies, traps, slug: slug(name) };
}).filter(Boolean).sort((a, b) => b.total - a.total);
console.assert(new Set(openings.map((o) => o.slug)).size === openings.length, 'opening pages: unique slugs');

const sideName = (c) => (c === 'w' ? 'White' : 'Black');

function faq(o) {
  const me = sideName(o.side), low = sum(nodeAt(o.moves), [0, 1], o.side), high = sum(nodeAt(o.moves), [5, 6, 7, 8], o.side);
  const club = o.replies[1], top = o.bands.reduce((a, b) => (b.share > a.share ? b : a));
  const verdict = (s) => (s >= 0.52 ? 'better than even' : s <= 0.48 ? 'below even' : 'about even');
  return [
    [`Is the ${o.name} good for beginners?`, `Under 1200 on Lichess blitz, ${me} scores ${pct(low.s)} with the ${o.name} over ${fmt(low.g)} games, ${verdict(low.s)} (50% is an even score). ${low.s >= 0.5 ? 'It does well at that level, ' : 'It is playable at that level, '}and it is easier when you know the replies you will meet.`],
    club.kids.length && [o.reply ? `What is the most common reply to the ${o.name}?` : `What does ${me} usually play next in the ${o.name}?`, `Between 1200 and 1799 the most common ${o.reply ? 'reply' : 'next move'} is ${sanAt(club.kids[0].m, o.moves.length)} (${pct(club.kids[0].share)} of games)${club.kids[1] ? `, then ${sanAt(club.kids[1].m, o.moves.length)} (${pct(club.kids[1].share)})` : ''}.`],
    [`At what rating is the ${o.name} most popular?`, `At ${band(top.i)}, where ${pct(top.share, 1)} of Lichess blitz games reach it.`],
    [`Does the ${o.name} score better at low or high ratings?`, `${me} scores ${pct(low.s)} with it under 1200 and ${pct(high.s)} at 1800 and up${Math.abs(low.s - high.s) < 0.02 ? ', about the same' : low.s > high.s ? ', so it scores better at lower ratings' : ', so it holds up better as the level rises'}.`],
    [`How can I practise the ${o.name}?`, `On Chess Labs the trainer plays the ${o.name} against the moves real Lichess players at your rating choose, so you learn the lines you will actually meet. It is free.`],
  ].filter(Boolean);
}

function page(o) {
  const me = sideName(o.side), them = sideName(o.side === 'w' ? 'b' : 'w'), club = o.bands.slice(2, 5);
  const clubScore = sum(nodeAt(o.moves), [2, 3, 4], o.side), qa = faq(o);
  const title = `${o.name} (${numbered(o.moves)}): what players at your rating play · Chess Labs`;
  const desc = `The ${o.name} on Lichess: how often players at each rating play it, how it scores for ${me} (${pct(clubScore.s)} at 1200–1799), the replies you will meet, and its traps.`;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: `${o.name}: what players at your rating play`, description: desc, url: `${SITE}/opening/${o.slug}`, publisher: { '@type': 'Organization', name: 'Chess Labs', url: SITE } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  const practise = `./?practise=${o.side}~${encodeURIComponent(o.key.split(':')[0])}`;
  return head(title, desc, `opening/${o.slug}.html`) + `  <main class="wrap trap-page">
    <p class="trap-crumbs"><a href="opening/">Chess openings</a> › ${me}</p>
    <h1>${esc(o.name)}</h1>
    <p class="trap-lead">${esc(numbered(o.moves))}. A choice for <b>${me}</b>. Between 1200 and 1799 on Lichess blitz, ${pct(club.reduce((a, b) => a + b.g, 0) / club.reduce((a, b) => a + ROOT[b.i], 0), 1)} of games reach it and ${me} scores ${pct(clubScore.s)} with it.</p>
    <div class="trap-grid">
      <div class="board-frame"><div id="board" class="board mini" data-moves="${esc(o.moves.join(' '))}" data-slip="${o.moves.length - 1}" data-side="${o.side}" role="img" aria-label="Chessboard showing the ${esc(o.name)}"></div>
        <div class="trap-ctl"><button type="button" class="ghost" data-go="start" aria-label="To the start">«</button><button type="button" class="ghost" data-go="-1" aria-label="Back one move">‹</button><button type="button" class="cta" data-go="play">Play</button><button type="button" class="ghost" data-go="1" aria-label="Forward one move">›</button><button type="button" class="ghost" data-go="end" aria-label="To the end">»</button></div>
      </div>
      <div class="trap-text">
        <h2>The moves</h2>
        <p class="trap-moves">${numbered(o.moves).split(' ').map((m, i) => `<button type="button" data-ply="${i + 1}">${esc(m)}</button>`).join(' ')}</p>
        <h2>How popular is the ${esc(o.name)} at each rating?</h2>
        <div class="op-table"><table>
          <thead><tr><th scope="col">Lichess blitz rating</th><th scope="col">Games that reach it</th><th scope="col">${me} scores</th></tr></thead>
          <tbody>${o.bands.filter((b) => b.g >= 100).map((b) => `<tr><td>${band(b.i)}</td><td>${pct(b.share, 1)} <small>(${fmt(b.g)})</small></td><td>${pct(b.s)}</td></tr>`).join('')}</tbody>
        </table></div>
        <p class="op-note">A score is wins plus half the draws. From ${fmt(src.games)} rated Lichess blitz games.</p>
        <h2>${o.reply ? `What does ${them} play against it?` : `How does ${me} go on?`}</h2>
        ${o.replies.filter((r) => r.kids.length).map((r) => `<h3>${r.label}</h3><ul class="op-replies">${r.kids.map((k) => `<li><b>${esc(sanAt(k.m, o.moves.length))}</b> <span>${pct(k.share)} of games · ${me} scores ${pct(k.s)}</span></li>`).join('')}</ul>`).join('\n        ')}
        ${o.traps.length ? `<h2>Traps in the ${esc(o.name)}</h2><ul class="trap-more">${o.traps.map((t) => `<li><a href="traps/${trapSlug(t)}.html">${esc(t.name)}</a></li>`).join('')}</ul>` : ''}
        <p class="trap-cta"><a class="cta" href="${practise}">Practise the ${esc(o.name)}</a><small>Free. The trainer plays the replies players at your rating choose.</small></p>
        <h2>Questions about the ${esc(o.name)}</h2>
        <dl class="op-faq">${qa.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>
      </div>
    </div>
  </main>
${ld.map((x) => `  <script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
  <script type="module" src="traps/trap-page.js?v=${v}"></script>
` + foot;
}

function indexPage() {
  const title = 'Chess openings by rating: what Lichess players really play · Chess Labs';
  const desc = `${openings.length} chess openings with how often players at each rating play them, how they score, and the replies you will meet, from ${fmt(src.games)} Lichess blitz games.`;
  const group = (side) => openings.filter((o) => o.side === side).map((o) => {
    const s = sum(nodeAt(o.moves), [2, 3, 4], side);
    return `<li><a href="opening/${o.slug}.html"><b>${esc(o.name)}</b><span>${esc(numbered(o.moves))} · scores ${pct(s.s)} at 1200–1799</span></a></li>`;
  }).join('');
  return head(title, desc, 'opening/') + `  <main class="wrap trap-page">
    <h1>Chess openings by rating</h1>
    <p class="trap-lead">What Lichess players at each rating actually play, how each opening scores for the side that chooses it, and the replies you will meet. From ${fmt(src.games)} rated blitz games.</p>
    <h2>Openings for White</h2><ul class="trap-list">${group('w')}</ul>
    <h2>Defences for Black</h2><ul class="trap-list">${group('b')}</ul>
    <p class="trap-cta"><a class="cta" href="traps/">Opening traps</a></p>
  </main>
` + foot;
}

mkdirSync(root + 'opening', { recursive: true });
for (const o of openings) writeFileSync(`${root}opening/${o.slug}.html`, page(o));
writeFileSync(root + 'opening/index.html', indexPage());
writeFileSync(root + 'opening/pages.json', JSON.stringify(openings.map((o) => ({ slug: o.slug, key: o.key }))));

const sm = root + 'sitemap.xml', urls = readFileSync(sm, 'utf8').match(/<loc>[^<]+<\/loc>/g).map((x) => x.slice(5, -6)).filter((u) => !u.includes('/opening/'));
const all = [...urls, `${SITE}/opening/`, ...openings.map((o) => `${SITE}/opening/${o.slug}`)];
writeFileSync(sm, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...new Set(all.map((u) => u.replace(/\.html$/, '')))].map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`opening pages: ${openings.length}`);
