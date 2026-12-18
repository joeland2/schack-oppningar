// The frame of the static pages for search engines (traps/, players/): the head with its tags, the
// header and the footer, stamped with the site's ?v= like the rest of it.
import { readFileSync, existsSync } from 'node:fs';

export const root = new URL('..', import.meta.url).pathname;
export const v = readFileSync(root + 'index.html', 'utf8').match(/style\.css\?v=(\d+)/)?.[1] || '1';
export const SITE = 'https://chesslabs.gg';
// The style texts of playstyles.js: STYLES and STRENGTHS ([name, how it is read, icon]) and SIDES (name -> [strong at, weak spot, hardest against]).
// shortcut: read out of the site's own source by slicing, so a reshuffle there breaks this; move them to a shared module if it does
const block = (file, start, end) => { const s = readFileSync(root + file, 'utf8'), i = s.indexOf(start); return s.slice(i + start.length - 1, s.indexOf(end, i) + end.length); };
export const styleTexts = () => {
  const icons = readFileSync(root + 'playstyles.js', 'utf8').match(/^const SWORD = .*$/m)[0];
  const get = (file, start, end) => new Function(`${icons} return ${block(file, start, end)}`)();
  const t = { STYLES: get('playstyles.js', 'const STYLES = [', '\n];'), STRENGTHS: get('playstyles.js', 'const STRENGTHS = [', '\n];'),
    SIDES: get('playstyles.js', 'const SIDES = {', '\n};'), ABOUT: get('profile.js', 'const TYPE_ABOUT = {', '\n};') };
  console.assert(t.STYLES.length === 9 && t.STRENGTHS.length > 5 && t.SIDES.Striker && t.ABOUT.Striker, 'styleTexts: texts not found');
  return t;
};
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Canonical without .html: Cloudflare Pages 308-redirects x.html to x, and Google wants the final URL.
// A page's own share picture (tools/make_og_images.mjs), when it has one.
export const ogName = (path) => `img/og/${path.replace(/\.html$/, '').replace(/\/$/, '').replace(/\//g, '-')}.png`;
// A translated page (es/opening/x) shares the English page's picture.
const ogOf = (path) => (path = path.replace(/^(es|de|fr|pt|sv)\//, ''), existsSync(root + ogName(path)) ? `${SITE}/${ogName(path)}` : `${SITE}/og.png`);
// opts.lang: the page's language; opts.alts: [[lang, path]] of every language version, for hreflang.
export const head = (title, desc, path, index = true, url = `${SITE}/${path.replace(/\.html$/, '')}`, opts = {}) => `<!doctype html>
<html lang="${opts.lang || 'en'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <base href="/">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${url}">${(opts.alts || []).map(([l, p]) => `\n  <link rel="alternate" hreflang="${l}" href="${SITE}/${p.replace(/\.html$/, '')}">`).join('')}${opts.alts ? `\n  <link rel="alternate" hreflang="x-default" href="${SITE}/${opts.alts[0][1].replace(/\.html$/, '')}">` : ''}${index ? '' : '\n  <meta name="robots" content="noindex">'}
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <meta property="og:site_name" content="Chess Labs">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${ogOf(path)}">
  <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Geist:wght@400;500;700&family=Geist+Mono:wght@400;500&display=swap">
  <link rel="stylesheet" href="style.css?v=${v}">
  <script src="header.js?v=${v}" defer></script>
  <script src="theme.js?v=${v}"></script>
</head>
<body>
  <header class="top">
    <div class="wrap top-in">
      <a class="brand" href="./">Chess<span>Labs</span></a>
      <nav class="top-nav" aria-label="Sections"><a href="./#openings">Openings</a><a href="profile.html">Profile</a></nav>
      <form class="top-search" action="profile.html" role="search"><input name="u" type="search" required maxlength="30" pattern="[A-Za-z0-9_\\-]{2,30}" placeholder="Find a player" aria-label="Find a player on Lichess or Chess.com" title="A Lichess or Chess.com username" autocomplete="off" autocapitalize="off" spellcheck="false"></form>
      <details class="top-players"><summary title="Your starred players" aria-label="Your starred players"><svg class="ico ico-solid" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg></summary><div class="top-players-menu"></div></details>
      <button id="theme" class="ghost theme" type="button" aria-label="Switch theme"></button>
    </div>
  </header>
`;
export const foot = `  <footer class="wrap foot-mini"><div class="foot-row"><a href="opening/">Chess openings by rating</a><a href="traps/">All opening traps</a><a href="traps/daily.html">Trap of the day</a><a href="players/">How the pros play</a><a href="./">Opening trainer</a><a href="profile.html">Find your play style</a><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a></div></footer>
</body>
</html>
`;

