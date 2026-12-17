// Static pages for search engines, one per well-known opening (opening/<slug>.html) and an index
// (opening/index.html): how often Lichess blitz players at each rating reach it, how it scores for the
// side that chooses it, the replies they meet, its traps, and a FAQ answered from those numbers.
// From data/explorer-blitz.json (see make_explorer.py) and the named lines in data/[a-e].tsv.
// Run by stamp.sh before make_trap_pages.mjs, so trap pages can link to their opening.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { NAMED_TRAPS } from '../traps.js';
import { root, v, SITE, esc, slug, head, foot } from './page-shell.mjs';
import { T, LANGS, nameIn } from './i18n.mjs';
import { OPENING_LINKS, linkList, checkLinks } from './creators.mjs';

const src = JSON.parse(readFileSync(process.env.EXPLORER || root + 'data/explorer-blitz.json', 'utf8')); // EXPLORER: an older month's file, to write its snapshot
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
  return { name, key, moves, side, reply: (moves.length % 2 ? 'b' : 'w') !== side, total, bands, replies, traps, family, slug: slug(name) };
}).filter(Boolean).sort((a, b) => b.total - a.total);
// Named variations with enough games get their own page (English only), linked from their family's.
const MIN_NAMED = 5000;
const taken = new Set(openings.map((o) => o.key));
const variations = [...LINES].filter(([name]) => name.includes(':') && !taken.has(name)).map(([name, moves]) => {
  const node = nodeAt(moves);
  if (!node || pad(node[0]).reduce((a, b) => a + b, 0) < MIN_NAMED) return null;
  const side = moves.length % 2 ? 'w' : 'b', games = pad(node[0]);
  const replies = GROUPS.map(([label, idx]) => {
    const all = sum(node, idx, side).g, kids = Object.entries(node[3] || {}).map(([m, n]) => ({ m, ...sum(n, idx, side) })).filter((k) => k.g).sort((a, b) => b.g - a.g).slice(0, 3);
    return { label, all, kids: kids.map((k) => ({ ...k, share: k.g / all })) };
  });
  const traps = NAMED_TRAPS.filter((t) => t.slip >= moves.length && moves.every((m, i) => clean(t.moves[i]) === m));
  return { name, key: name, moves, side, reply: true, total: games.reduce((a, b) => a + b, 0), bands: games.map((g, i) => ({ i, g, share: ROOT[i] ? g / ROOT[i] : 0, ...sum(node, [i], side) })), replies, traps, family: false, variation: true, slug: slug(name),
    parent: openings.find((o) => o.family && o.name === name.split(':')[0]) };
}).filter((x) => x && !openings.some((o) => o.slug === x.slug)).sort((a, b) => b.total - a.total);
for (const o of openings) o.variations = variations.filter((x) => x.parent === o);
console.assert(new Set([...openings, ...variations].map((o) => o.slug)).size === openings.length + variations.length, 'opening pages: unique slugs');

const sideName = (c) => (c === 'w' ? 'White' : 'Black');
const other = (c) => (c === 'w' ? 'b' : 'w');
const SPACE_PCT = new Set(['de', 'fr', 'sv']);
// Numbers in a language: 12.5% / 12,5 %, 8,000,000 / 8.000.000.
const fmtL = (L) => ({
  pct: (x, dp = 0) => `${(100 * x).toLocaleString(L.locale, { minimumFractionDigits: dp, maximumFractionDigits: dp })}${SPACE_PCT.has(L.code) ? ' ' : ''}%`,
  num: (n) => n.toLocaleString(L.locale),
});
for (const [code, L] of Object.entries(T)) L.code = code;
const pre = (lang) => (lang === 'en' ? '' : `${lang}/`);
const bandL = (L, i) => (i === 0 ? L.band(null, B[1]) : i === nb - 1 ? L.band(B[i], null) : L.band(B[i], B[i + 1] - 1));
const ldFaq = (qa) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) });
const faqHtml = (qa) => `<dl class="op-faq">${qa.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>`;
const boardHtml = (o, label) => `<div class="board-frame"><div id="board" class="board mini" data-moves="${esc(o.moves.join(' '))}" data-slip="${o.moves.length - 1}" data-side="${o.side}" role="img" aria-label="${esc(label)}"></div>
        <div class="trap-ctl"><button type="button" class="ghost" data-go="start" aria-label="To the start">«</button><button type="button" class="ghost" data-go="-1" aria-label="Back one move">‹</button><button type="button" class="cta" data-go="play">Play</button><button type="button" class="ghost" data-go="1" aria-label="Forward one move">›</button><button type="button" class="ghost" data-go="end" aria-label="To the end">»</button></div>
      </div>`;
const movesHtml = (o) => `<p class="trap-moves">${numbered(o.moves).split(' ').map((m, i) => `<button type="button" data-ply="${i + 1}">${esc(m)}</button>`).join(' ')}</p>`;
const langNav = (lang, pathOf) => `<p class="op-langs">${LANGS.map((l) => (l === lang ? `<b>${T[l].label}</b>` : `<a href="${pathOf(l)}" hreflang="${l}">${T[l].label}</a>`)).join(' · ')}</p>`;

// What the opening's page says: numbers first, then the sentences in each language.
function facts(o, F) {
  const node = nodeAt(o.moves), low = sum(node, [0, 1], o.side), high = sum(node, [5, 6, 7, 8], o.side), club = o.replies[1];
  const top = o.bands.reduce((a, b) => (b.share > a.share ? b : a));
  return {
    low: F.pct(low.s), lowGames: F.num(low.g), high: F.pct(high.s), lowOk: low.s >= 0.5, reply: o.reply,
    verdict: low.s >= 0.52 ? 'hi' : low.s <= 0.48 ? 'lo' : 'even',
    trend: Math.abs(low.s - high.s) < 0.02 ? 'same' : low.s > high.s ? 'low' : 'high',
    top1: club.kids[0] && sanAt(club.kids[0].m, o.moves.length), top1share: club.kids[0] && F.pct(club.kids[0].share),
    top2: club.kids[1] && sanAt(club.kids[1].m, o.moves.length), top2share: club.kids[1] && F.pct(club.kids[1].share),
    peak: null, peakI: top.i, peakShare: F.pct(top.share, 1),
  };
}

function page(o, lang = 'en') {
  const L = T[lang], F = fmtL(L), n = nameIn(lang, o.name), P = pre(lang);
  const me = L.side(o.side), them = L.side(other(o.side)), club = o.bands.slice(2, 5);
  const clubScore = sum(nodeAt(o.moves), [2, 3, 4], o.side), f = facts(o, F);
  f.peak = bandL(L, f.peakI);
  const qa = L.faq(n, me, f).filter(Boolean);
  const title = L.title(n, numbered(o.moves)), desc = L.desc(n, me, F.pct(clubScore.s));
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Article', inLanguage: lang, headline: n.bare, description: desc, url: `${SITE}/${P}opening/${o.slug}`, publisher: { '@type': 'Organization', name: 'Chess Labs', url: SITE } },
    ldFaq(qa),
  ];
  const practise = `./?practise=${o.side}~${encodeURIComponent(o.key.split(':')[0])}`;
  const translated = !o.variation, alts = translated ? LANGS.map((l) => [l, `${pre(l)}opening/${o.slug}.html`]) : null;
  const parent = o.parent && `<p class="trap-guide">${esc(L.parent(nameIn(lang, o.parent.name)))}: <a href="${P}opening/${o.parent.slug}.html">${esc(nameIn(lang, o.parent.name).bare)}</a></p>`;
  const vars = o.variations?.length && lang === 'en' ? `<h2>${esc(L.variations(n))}</h2><ul class="trap-more">${o.variations.map((v) => `<li><a href="opening/${v.slug}.html">${esc(v.name.split(': ').slice(1).join(': ') || v.name)}</a></li>`).join('')}</ul>` : '';
  return head(title, desc, `${P}opening/${o.slug}.html`, true, undefined, { lang, alts }) + `  <main class="wrap trap-page"${o.variation ? ' data-variation' : ''}>
    <p class="trap-crumbs"><a href="${P}opening/">${esc(L.root)}</a> › ${esc(L.side(o.side))}</p>
    <h1>${esc(n.bare)}</h1>${lang !== 'en' && n.bare !== o.name ? `<p class="op-en">${esc(o.name)}</p>` : ''}
    <p class="trap-lead">${L.lead(esc(numbered(o.moves)), me, F.pct(club.reduce((a, b) => a + b.g, 0) / club.reduce((a, b) => a + ROOT[b.i], 0), 1), F.pct(clubScore.s))}</p>
    ${alts ? langNav(lang, (l) => `${pre(l)}opening/${o.slug}.html`) : ''}
    <div class="trap-grid">
      ${boardHtml(o, n.bare)}
      <div class="trap-text">
        <h2>${esc(L.moves)}</h2>
        ${movesHtml(o)}
        ${parent || ''}
        <h2>${esc(L.popular(n))}</h2>
        <div class="op-table"><table>
          <thead><tr><th scope="col">${esc(L.thRating)}</th><th scope="col">${esc(L.thGames)}</th><th scope="col">${esc(L.thScores(me))}</th></tr></thead>
          <tbody>${o.bands.filter((b) => b.g >= 100).map((b) => `<tr><td>${bandL(L, b.i)}</td><td>${F.pct(b.share, 1)} <small>(${F.num(b.g)})</small></td><td>${F.pct(b.s)}</td></tr>`).join('')}</tbody>
        </table></div>
        <p class="op-note">${esc(L.note(F.num(src.games)))}</p>
        <h2>${esc(L.replies(o.reply, me, them))}</h2>
        ${o.replies.filter((r) => r.kids.length).map((r, gi) => `<h3>${L.groups[gi]}</h3><ul class="op-replies">${r.kids.map((k) => `<li><b>${esc(sanAt(k.m, o.moves.length))}</b> <span>${esc(L.replyLine(F.pct(k.share), me, F.pct(k.s)))}</span></li>`).join('')}</ul>`).join('\n        ')}
        ${o.how ? `<p class="trap-guide"><a href="${P}opening/how-to-beat-${o.slug}.html">${esc(L.howLink(n))}</a></p>` : ''}
        ${o.traps.length ? `<h2>${esc(L.traps(n))}</h2><ul class="trap-more">${o.traps.map((t) => `<li><a href="traps/${trapSlug(t)}.html">${esc(t.name)}</a></li>`).join('')}</ul>` : ''}
        ${vars}${lang === 'en' && OPENING_LINKS[o.slug] ? `<h2>Watch and listen</h2>${linkList(OPENING_LINKS[o.slug])}` : ''}
        <p class="trap-cta"><a class="cta" href="${practise}">${esc(L.practise(n))}</a><small>${esc(L.practiseNote)}</small></p>
        <h2>${esc(L.questions(n))}</h2>
        ${faqHtml(qa)}
      </div>
    </div>
  </main>
${ld.map((x) => `  <script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
  <script type="module" src="traps/trap-page.js?v=${v}"></script>
` + foot;
}

// How to beat an opening: the replies the other side plays at each level, and which score best for them.
// When the opening's own side moves next (King's Indian after 3.Nc3), it is read after their most played move.
function howData(o) {
  const all = [0, 1, 2, 3, 4, 5, 6, 7, 8], node = nodeAt(o.moves);
  let base = o.moves;
  if (!o.reply) {
    const top = Object.entries(node[3] || {}).map(([m, n]) => [m, sum(n, all, o.side).g]).sort((a, b) => b[1] - a[1])[0];
    if (!top) return null;
    base = [...o.moves, top[0]];
  }
  const at = nodeAt(base), them = other(o.side);
  if (!at || !at[3]) return null;
  const groups = GROUPS.map(([, idx]) => {
    const total = sum(at, idx, them).g;
    const rows = Object.entries(at[3]).map(([m, n]) => ({ m, san: sanAt(m, base.length), ...sum(n, idx, them) })).filter((r) => r.g >= 200).map((r) => ({ ...r, share: r.g / total }))
      .filter((r) => r.share >= 0.05).sort((a, b) => b.g - a.g).slice(0, 5);
    return { idx, total, rows, best: rows.reduce((a, r) => (!a || r.s > a.s ? r : a), null), most: rows[0] };
  });
  return groups[1].rows.length >= 2 ? { base, groups, vs: sum(at, [2, 3, 4], them) } : null;
}

function howPage(o, lang = 'en') {
  const L = T[lang], F = fmtL(L), n = nameIn(lang, o.name), P = pre(lang), h = o.how;
  const them = L.side(other(o.side)), [low, club] = h.groups;
  const f = { best: club.best.san, bestS: F.pct(club.best.s), most: club.most.san, mostS: F.pct(club.most.s), bestLow: (low.best || club.best).san, bestLowS: F.pct((low.best || club.best).s), vsS: F.pct(h.vs.s), vsSnum: h.vs.s };
  const qa = L.hFaq(n, them, f);
  const title = L.hTitle(n), desc = L.hDesc(n, them, f.best, f.bestS);
  const path = (l) => `${pre(l)}opening/how-to-beat-${o.slug}.html`, alts = LANGS.map((l) => [l, path(l)]);
  const board = { ...o, moves: h.base, side: other(o.side) };
  return head(title, desc, path(lang), true, undefined, { lang, alts }) + `  <main class="wrap trap-page">
    <p class="trap-crumbs"><a href="${P}opening/">${esc(L.root)}</a> › <a href="${P}opening/${o.slug}.html">${esc(n.bare)}</a></p>
    <h1>${esc(L.hH1(n))}</h1>
    <p class="trap-lead">${esc(L.hLead(n, them, F.num(src.games)))}</p>
    ${langNav(lang, path)}
    <div class="trap-grid">
      ${boardHtml(board, n.bare)}
      <div class="trap-text">
        <h2>${esc(L.moves)}</h2>
        ${movesHtml(board)}
        ${h.groups.filter((g) => g.rows.length).map((g, gi) => `<h2>${L.groups[gi]}</h2>
        <p>${L.hBest(them, esc(g.best.san), F.pct(g.best.s), F.pct(g.best.share))} ${g.most !== g.best ? esc(L.hMost(g.most.san, F.pct(g.most.share))) : ''}</p>
        <div class="op-table"><table><thead><tr>${L.hTh.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead>
          <tbody>${g.rows.map((r) => `<tr${r === g.best ? ' class="op-best"' : ''}><td><b>${esc(r.san)}</b></td><td>${F.pct(r.share)}</td><td>${F.pct(r.s)}</td></tr>`).join('')}</tbody></table></div>`).join('\n        ')}
        <p class="op-note">${esc(L.hNote)}</p>
        <p class="trap-cta"><a class="cta" href="./?practise=${other(o.side)}~${encodeURIComponent(o.key.split(':')[0])}">${esc(L.hCta(n))}</a><small>${esc(L.practiseNote)}</small></p>
        ${faqHtml(qa)}
      </div>
    </div>
  </main>
  <script type="application/ld+json">${JSON.stringify(ldFaq(qa))}</script>
  <script type="module" src="traps/trap-page.js?v=${v}"></script>
` + foot;
}

// Ranked lists: the openings that score best at a level (one page per level), and the most played ones.
const LEVELS = [
  ['beginners', 'beginners', 'under 1200', [0, 1]],
  ['1200', '1200–1599 players', '1200–1599', [2, 3]],
  ['1600', '1600–1999 players', '1600–1999', [4, 5]],
  ['2000', '2000+ players', '2000 and up', [6, 7, 8]],
];
const bestSlug = (l) => `best-chess-openings-for-${l[0]}`;
const games = (idx) => idx.reduce((a, i) => a + ROOT[i], 0);
// Best: at least 0.2% of the level's games, ranked by the chooser's score.
const ranked = (idx, side) => openings.filter((o) => o.side === side).map((o) => ({ o, ...sum(nodeAt(o.moves), idx, side) }))
  .filter((r) => r.g >= 2000 && r.g / games(idx) >= 0.002).sort((a, b) => b.s - a.s).slice(0, 10);
const row = (r, idx, n) => `<tr><td>${n + 1}</td><td><a href="opening/${r.o.slug}.html">${esc(r.o.name)}</a> <small>${esc(numbered(r.o.moves))}</small></td><td>${pct(r.s)}</td><td>${pct(r.g / games(idx), 1)}</td></tr>`;
const table = (rows, idx, side) => `<div class="op-table"><table><thead><tr><th scope="col">#</th><th scope="col">Opening</th><th scope="col">${sideName(side)} scores</th><th scope="col">Games that reach it</th></tr></thead><tbody>${rows.map((r, n) => row(r, idx, n)).join('')}</tbody></table></div>`;

function bestPage(l) {
  const [, who, label, idx] = l, w = ranked(idx, 'w'), b = ranked(idx, 'b');
  const title = `Best chess openings for ${who}, by real results · Chess Labs`;
  const desc = `The openings that score best for White and Black at ${label} on Lichess, from ${fmt(src.games)} rated blitz games: ${w[0].o.name} (${pct(w[0].s)}) for White, ${b[0].o.name} (${pct(b[0].s)}) for Black.`;
  const qa = [
    [`What is the best chess opening for ${who} as White?`, `At ${label} on Lichess blitz, the ${w[0].o.name} (${numbered(w[0].o.moves)}) scores best for White, ${pct(w[0].s)}, followed by the ${w[1].o.name} (${pct(w[1].s)}) and the ${w[2].o.name} (${pct(w[2].s)}).`],
    [`What is the best chess opening for ${who} as Black?`, `At ${label}, the ${b[0].o.name} (${numbered(b[0].o.moves)}) scores best for Black, ${pct(b[0].s)}, followed by the ${b[1].o.name} (${pct(b[1].s)}) and the ${b[2].o.name} (${pct(b[2].s)}).`],
    ['How is "best" measured here?', `By score: wins plus half the draws, for the side that chooses the opening, in rated Lichess blitz games between players at ${label}. Only openings that reach at least 0.2% of games at that level are ranked, so rare tricks with few games do not top the list.`],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  return head(title, desc, `opening/${bestSlug(l)}.html`) + `  <main class="wrap trap-page">
    <p class="trap-crumbs"><a href="opening/">Chess openings</a> › Best openings</p>
    <h1>Best chess openings for ${esc(who)}</h1>
    <p class="trap-lead">Not what the books say, what wins: the openings that score best for each side when players at ${esc(label)} on Lichess meet them. From ${fmt(src.games)} rated blitz games.</p>
    <p class="op-levels">${LEVELS.map((x) => (x === l ? `<b>${esc(x[1])}</b>` : `<a href="opening/${bestSlug(x)}.html">${esc(x[1])}</a>`)).join(' · ')}</p>
    <h2>Best openings for White at ${esc(label)}</h2>${table(w, idx, 'w')}
    <h2>Best defences for Black at ${esc(label)}</h2>${table(b, idx, 'b')}
    <p class="op-note">A score is wins plus half the draws for the side that chooses the opening. Only openings that reach at least 0.2% of games at this level are ranked.</p>
    <h2>Watch and listen</h2>${linkList(OPENING_LINKS.best)}
    <p class="trap-cta"><a class="cta" href="./">Practise them against players at your level</a><small>Free. The trainer plays the replies players at your rating choose.</small></p>
    <h2>Questions</h2>
    <dl class="op-faq">${qa.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>
  </main>
  <script type="application/ld+json">${JSON.stringify(ld)}</script>
` + foot;
}

// Most played: families only, and none inside another listed one, so the shares do not overlap.
const roots = openings.filter((o) => o.family && !openings.some((x) => x !== o && x.family && x.moves.length < o.moves.length && x.moves.every((m, i) => o.moves[i] === m)));
const POPULAR = 'most-popular-chess-openings';
const MONTH = (src.source.match(/(\d{4})-(\d{2})\.pgn/) || []).slice(1);
const monthName = MONTH.length ? `${new Date(Date.UTC(+MONTH[0], +MONTH[1] - 1)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })} ${MONTH[0]}` : 'recent months';
function popularPage() {
  const groups = [['Under 1000', [0]], ['1000–1199', [1]], ['1200–1399', [2]], ['1400–1599', [3]], ['1600–1799', [4]], ['1800–1999', [5]], ['2000–2199', [6]], ['2200 and up', [7, 8]]];
  const top = (idx) => roots.map((o) => ({ o, ...sum(nodeAt(o.moves), idx, o.side) })).sort((a, b) => b.g - a.g).slice(0, 10);
  const all = top([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const title = `The most popular chess openings in ${monthName}, by rating · Chess Labs`;
  const desc = `Which openings Lichess players actually play at every rating, from ${fmt(src.games)} rated blitz games in ${monthName}: ${all.slice(0, 3).map((r) => r.o.name).join(', ')} lead overall.`;
  const qa = [
    ['What is the most popular chess opening?', `In ${fmt(src.games)} rated Lichess blitz games from ${monthName}, the ${all[0].o.name} is the most played named opening, reached in ${pct(all[0].g / games([0, 1, 2, 3, 4, 5, 6, 7, 8]), 1)} of games, then the ${all[1].o.name} and the ${all[2].o.name}.`],
    ...groups.filter((_, i) => i % 2 === 0).map(([label, idx]) => { const t = top(idx); return [`What openings do ${label.toLowerCase()} players play most?`, `At ${label.toLowerCase()} the most played are the ${t[0].o.name} (${pct(t[0].g / games(idx), 1)} of games), the ${t[1].o.name} (${pct(t[1].g / games(idx), 1)}) and the ${t[2].o.name} (${pct(t[2].g / games(idx), 1)}).`]; }),
  ];
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Dataset', name: `Most popular chess openings by rating, ${monthName}`, description: desc, url: `${SITE}/opening/${POPULAR}`, creator: { '@type': 'Organization', name: 'Chess Labs', url: SITE }, isBasedOn: src.source, license: 'https://creativecommons.org/publicdomain/zero/1.0/', temporalCoverage: MONTH.join('-') },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  const tbl = (idx) => `<div class="op-table"><table><thead><tr><th scope="col">#</th><th scope="col">Opening</th><th scope="col">Games that reach it</th><th scope="col">The side that chooses it scores</th></tr></thead><tbody>${top(idx).map((r, n) => `<tr><td>${n + 1}</td><td><a href="opening/${r.o.slug}.html">${esc(r.o.name)}</a> <small>${sideName(r.o.side)}</small></td><td>${pct(r.g / games(idx), 1)}</td><td>${pct(r.s)}</td></tr>`).join('')}</tbody></table></div>`;
  return head(title, desc, `opening/${POPULAR}.html`) + `  <main class="wrap trap-page">
    <p class="trap-crumbs"><a href="opening/">Chess openings</a> › Most popular</p>
    <h1>The most popular chess openings, by rating</h1>
    <p class="trap-lead">What players really play, not what the books recommend: the named openings reached most often in ${fmt(src.games)} rated Lichess blitz games from ${esc(monthName)}, at every rating.</p>
    <h2>All ratings</h2>${tbl([0, 1, 2, 3, 4, 5, 6, 7, 8])}
    ${groups.map(([label, idx]) => `<h2>${label}</h2>${tbl(idx)}`).join('\n    ')}
    <p class="op-note">An opening counts once the game reaches its first named position, so a game in the Najdorf also counts for the Sicilian. Data: <a href="https://database.lichess.org/">the Lichess open database</a>, free to reuse; cite chesslabs.gg if you use these tables.</p>
    <h2>Questions</h2>
    <dl class="op-faq">${qa.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>
  </main>
${ld.map((x) => `  <script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
` + foot;
}


// Each month's shares and scores, kept in data/opening-history/<YYYY-MM>.json, so the trends page can
// compare this month with the last: [share, score] per rating group (TREND_GROUPS), for every opening.
const TREND_GROUPS = [['All ratings', [0, 1, 2, 3, 4, 5, 6, 7, 8]], ...GROUPS];
const HIST = root + 'data/opening-history/';
mkdirSync(HIST, { recursive: true });
if (MONTH.length) writeFileSync(`${HIST}${MONTH.join('-')}.json`, JSON.stringify({ month: MONTH.join('-'), games: src.games,
  rows: Object.fromEntries(roots.map((o) => [o.name, TREND_GROUPS.map(([, idx]) => { const r = sum(nodeAt(o.moves), idx, o.side); return [+(r.g / games(idx)).toFixed(5), +r.s.toFixed(4)]; })])) }));
if (process.env.SNAPSHOT_ONLY) { console.log(`snapshot ${MONTH.join('-')}`); process.exit(0); }
const TRENDS = 'chess-opening-trends';
const months = readdirSync(HIST).filter((f) => /^\d{4}-\d{2}\.json$/.test(f)).sort().map((f) => JSON.parse(readFileSync(HIST + f, 'utf8')));
const nameOf = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1)).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
function trendsPage() {
  const [prev, now] = months.slice(-2), a = nameOf(now.month), b = nameOf(prev.month);
  const pp = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(100 * x).toFixed(2)} pts`;
  const moves = (gi) => roots.filter((o) => now.rows[o.name] && prev.rows[o.name] && Math.max(now.rows[o.name][gi][0], prev.rows[o.name][gi][0]) >= 0.005)
    .map((o) => ({ o, now: now.rows[o.name][gi][0], d: now.rows[o.name][gi][0] - prev.rows[o.name][gi][0], ds: now.rows[o.name][gi][1] - prev.rows[o.name][gi][1] })).sort((x, y) => y.d - x.d);
  // Bars in the cells: the share against the biggest in the table, the change against the biggest change.
  const rows = (list) => { const top = Math.max(...list.map((r) => r.now)), most = Math.max(...list.map((r) => Math.abs(r.d))) || 1;
    return list.map((r) => `<tr><td><a href="opening/${r.o.slug}.html">${esc(r.o.name)}</a></td><td class="tr-bar"><i style="--w:${(100 * r.now / top).toFixed(0)}%"></i><span>${pct(r.now, 1)}</span></td><td class="tr-bar ${r.d > 0 ? 'up' : r.d < 0 ? 'down' : ''}"><i style="--w:${(100 * Math.abs(r.d) / most).toFixed(0)}%"></i><span>${r.d > 0 ? '▲' : r.d < 0 ? '▼' : ''} ${pp(r.d)}</span></td><td>${r.ds >= 0 ? '+' : '−'}${Math.abs(100 * r.ds).toFixed(1)} pts</td></tr>`).join(''); };
  const tbl = (list) => `<div class="op-table"><table><thead><tr><th scope="col">Opening</th><th scope="col">Share of games, ${esc(a)}</th><th scope="col">Change in share</th><th scope="col">Change in score</th></tr></thead><tbody>${rows(list)}</tbody></table></div>`;
  const all = moves(0), up = all[0], down = all.at(-1);
  const title = `Chess opening trends, ${a}: what is rising and falling at every rating · Chess Labs`;
  const desc = `Which chess openings Lichess blitz players picked up and dropped in ${a} compared with ${b}, at every rating: the ${up.o.name} rose most (${pp(up.d)}), the ${down.o.name} fell most (${pp(down.d)}).`;
  const qa = [[`Which chess opening is getting more popular?`, `In ${a}, the ${up.o.name} gained the most: ${pp(up.d)} of rated Lichess blitz games compared with ${b}, to ${pct(up.now, 1)}.`],
    [`Which chess opening is getting less popular?`, `In ${a}, the ${down.o.name} lost the most: ${pp(down.d)} of games compared with ${b}, to ${pct(down.now, 1)}.`]];
  const ld = [{ '@context': 'https://schema.org', '@type': 'Dataset', name: `Chess opening trends, ${a}`, description: desc, url: `${SITE}/opening/${TRENDS}`, creator: { '@type': 'Organization', name: 'Chess Labs', url: SITE }, isBasedOn: src.source, license: 'https://creativecommons.org/publicdomain/zero/1.0/', temporalCoverage: `${prev.month}/${now.month}` },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, x]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: x } })) }];
  return head(title, desc, `opening/${TRENDS}.html`) + `  <main class="wrap trap-page">
    <p class="trap-crumbs"><a href="opening/">Chess openings</a> › Trends</p>
    <h1>Chess opening trends, ${esc(a)}</h1>
    <p class="trap-lead">What Lichess blitz players picked up and dropped in ${esc(a)} compared with ${esc(b)}: ${fmt(now.games)} rated games against ${fmt(prev.games)}. Updated every month.</p>
    <div class="tr-heads"><a class="tr-head up" href="opening/${up.o.slug}.html"><small>Rising most</small><b>▲ ${pp(up.d)}</b><span>${esc(up.o.name)}</span><small>now ${pct(up.now, 1)} of games</small></a><a class="tr-head down" href="opening/${down.o.slug}.html"><small>Falling most</small><b>▼ ${pp(down.d)}</b><span>${esc(down.o.name)}</span><small>now ${pct(down.now, 1)} of games</small></a></div>
    ${TREND_GROUPS.map(([label], gi) => { const l = moves(gi); return `<h2>${label}: rising</h2>${tbl(l.slice(0, 5))}<h2>${label}: falling</h2>${tbl(l.slice(-5).reverse())}`; }).join('\n    ')}
    <p class="op-note">Share: the games that reach the opening's first named position. A change of +0.50 pts means half a percent more of all games. Openings under 0.5% of games are left out. Data: <a href="https://database.lichess.org/">the Lichess open database</a>; cite chesslabs.gg if you use these tables.</p>
    <h2>Questions</h2>
    <dl class="op-faq">${qa.map(([q, x]) => `<dt>${esc(q)}</dt><dd>${esc(x)}</dd>`).join('')}</dl>
  </main>
${ld.map((x) => `  <script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
` + foot;
}

function indexPage(lang = 'en') {
  const L = T[lang], X = L.idx, F = fmtL(L), P = pre(lang);
  const title = `${X.t} · Chess Labs`, desc = X.lead(F.num(src.games));
  const item = (o, href, label) => `<li><a href="${href}"><b>${esc(label)}</b><span>${esc(numbered(o.moves))} · ${esc(X.item(F.pct(sum(nodeAt(o.moves), [2, 3, 4], o.side).s)))}</span></a></li>`;
  const group = (side) => openings.filter((o) => o.side === side).map((o) => item(o, `${P}opening/${o.slug}.html`, nameIn(lang, o.name).bare)).join('');
  const alts = LANGS.map((l) => [l, `${pre(l)}opening/`]);
  return head(title, desc, `${P}opening/`, true, undefined, { lang, alts }) + `  <main class="wrap trap-page">
    <h1>${esc(X.h1)}</h1>
    <p class="trap-lead">${esc(X.lead(F.num(src.games)))}</p>
    ${langNav(lang, (l) => `${pre(l)}opening/`)}
    <h2>${esc(X.w)}</h2><ul class="trap-list">${group('w')}</ul>
    <h2>${esc(X.b)}</h2><ul class="trap-list">${group('b')}</ul>
    <h2>${esc(X.how)}</h2><ul class="trap-more">${openings.filter((o) => o.how).map((o) => `<li><a href="${P}opening/how-to-beat-${o.slug}.html">${esc(L.hH1(nameIn(lang, o.name)))}</a></li>`).join('')}</ul>
    ${lang === 'en' ? `<h2>Rankings</h2><ul class="trap-more"><li><a href="opening/${POPULAR}.html">The most popular chess openings by rating</a></li>${months.length > 1 ? `<li><a href="opening/${TRENDS}.html">Chess opening trends this month</a></li>` : ''}${LEVELS.map((l) => `<li><a href="opening/${bestSlug(l)}.html">Best chess openings for ${esc(l[1])}</a></li>`).join('')}</ul>
    <h2>${X.vars}</h2><ul class="trap-more">${variations.map((x) => `<li><a href="opening/${x.slug}.html">${esc(x.name)}</a></li>`).join('')}</ul>` : ''}
    <p class="trap-cta"><a class="cta" href="traps/">Opening traps</a></p>
  </main>
` + foot;
}

for (const o of openings) o.how = howData(o);
mkdirSync(root + 'opening', { recursive: true });
for (const lang of LANGS) {
  mkdirSync(`${root}${pre(lang)}opening`, { recursive: true });
  for (const o of openings) {
    writeFileSync(`${root}${pre(lang)}opening/${o.slug}.html`, page(o, lang));
    if (o.how) writeFileSync(`${root}${pre(lang)}opening/how-to-beat-${o.slug}.html`, howPage(o, lang));
  }
  if (lang !== 'en') writeFileSync(`${root}${lang}/opening/index.html`, indexPage(lang));
}
for (const x of variations) writeFileSync(`${root}opening/${x.slug}.html`, page(x));
writeFileSync(root + 'opening/index.html', indexPage());
for (const l of LEVELS) writeFileSync(`${root}opening/${bestSlug(l)}.html`, bestPage(l));
writeFileSync(`${root}opening/${POPULAR}.html`, popularPage());
if (months.length > 1) writeFileSync(`${root}opening/${TRENDS}.html`, trendsPage());
checkLinks(OPENING_LINKS, [...openings, ...variations].map((o) => o.slug));
writeFileSync(root + 'opening/pages.json', JSON.stringify(openings.map((o) => ({ slug: o.slug, key: o.key }))));

const sm = root + 'sitemap.xml', urls = readFileSync(sm, 'utf8').match(/<loc>[^<]+<\/loc>/g).map((x) => x.slice(5, -6)).filter((u) => !u.includes('/opening/'));
const all = [...urls.filter((u) => !/\/(es|de|fr|pt|sv)\/opening\//.test(u)), `${SITE}/opening/`, `${SITE}/opening/${POPULAR}`, ...(months.length > 1 ? [`${SITE}/opening/${TRENDS}`] : []), ...LEVELS.map((l) => `${SITE}/opening/${bestSlug(l)}`), ...LANGS.flatMap((l) => [...(l === 'en' ? [] : [`${SITE}/${l}/opening/`]), ...openings.flatMap((o) => [`${SITE}/${pre(l)}opening/${o.slug}`, ...(o.how ? [`${SITE}/${pre(l)}opening/how-to-beat-${o.slug}`] : [])])]), ...variations.map((x) => `${SITE}/opening/${x.slug}`)];
writeFileSync(sm, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...new Set(all.map((u) => u.replace(/\.html$/, '')))].map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`opening pages: ${openings.length} openings, ${openings.filter((o) => o.how).length} how-to-beat, ${variations.length} variations, × ${LANGS.length} languages`);
