// privacy.html and terms.html: what the site stores and the rules for using it. TikTok and Meta ask for both
// before an app may post. Run by stamp.sh. Keep it in step with the privacy note on the trainer (index.html).
import { writeFileSync } from 'node:fs';
import { root, head, foot } from './page-shell.mjs';

const UPDATED = '13 December 2026', CONTACT = '<a href="https://github.com/joeland2/schack-oppningar/issues">github.com/joeland2/schack-oppningar/issues</a>';
const page = (path, title, desc, body) => head(`${title} · Chess Labs`, desc, path) + `  <main class="wrap legal">
    <h1>${title}</h1>
    <p class="legal-date">Last updated ${UPDATED}</p>
${body}
  </main>
` + foot;

writeFileSync(root + 'privacy.html', page('privacy.html', 'Privacy policy', 'What Chess Labs stores about you, why, and how to have it removed.', `
    <p>Chess Labs (chesslabs.gg) is a free site for learning chess openings and traps and for looking at how players play. This page says what it stores and why.</p>
    <h2>What is stored</h2>
    <ul>
      <li><b>Use of the site.</b> Pages visited and how long you stay on each, profiles looked up and openings practised, with a random id for this browser, your country, and your IP address with its last part removed, so it points to no one. This is only used to see how the site is used.</li>
      <li><b>When you log in with Lichess.</b> Your Lichess username, your player card (rating, skills, style, openings), which is shown on the leaderboard, and your progress in the trainer (stars, lines, favourites, starred players and settings), so it follows you to every device. Chess Labs never sees your Lichess password.</li>
      <li><b>When you become a supporter.</b> Payment goes through Stripe, which handles your card details; Chess Labs never sees them. Chess Labs keeps that your Lichess name is a supporter and the Stripe customer and subscription ids needed to manage it.</li>
      <li><b>In your browser.</b> Your settings and progress are also kept in your browser's local storage. No advertising or tracking cookies are used.</li>
    </ul>
    <p>Nothing else about you is stored. Nothing is sold or shared for advertising.</p>
    <h2>Public chess data</h2>
    <p>Profiles and games are read from the public Lichess and Chess.com APIs when you look up a player. Chess Labs shows what those sites already make public.</p>
    <h2>Where it is kept</h2>
    <p>The site runs on Cloudflare Pages, and stored data is kept in a Supabase database, and payments are handled by Stripe. They act as processors for Chess Labs.</p>
    <h2>Social media</h2>
    <p>Chess Labs posts its own content (the trap of the day and trap videos) to its own accounts on Bluesky, Instagram and TikTok. The apps used for this only post to those accounts. They do not log in other people or collect data about anyone who sees the posts.</p>
    <h2>Your choices</h2>
    <p>You can use the whole site without logging in. Clearing your browser's site data removes what is kept there. To have your stored data removed, or with any question, open an issue at ${CONTACT} and data tied to your Lichess name is deleted.</p>
    <h2>Changes</h2>
    <p>If this policy changes, the date at the top changes with it.</p>`));

writeFileSync(root + 'terms.html', page('terms.html', 'Terms of service', 'The rules for using Chess Labs.', `
    <p>By using Chess Labs (chesslabs.gg) you agree to these terms.</p>
    <h2>The service</h2>
    <p>Chess Labs is free. It is offered as it is, without any guarantee that it is correct, complete or always available. Ratings, statistics and advice on the site are estimates for learning, not official ratings.</p>
    <h2>Supporting</h2>
    <p>Everything on the site is free. Supporters pay a monthly amount through Stripe and get to try new features first. The subscription can be cancelled at any time from your profile, on Stripe's own page.</p>
    <h2>Your account</h2>
    <p>Logging in goes through Lichess. You are responsible for your Lichess account. Do not try to break, overload or misuse the site or its data.</p>
    <h2>Content</h2>
    <p>The site's code is open source under the AGPL-3.0 (<a href="https://github.com/joeland2/schack-oppningar">github.com/joeland2/schack-oppningar</a>). Game data comes from Lichess and Chess.com under their own terms. The opponent engine is Maia 3 by CSSLab, University of Toronto.</p>
    <h2>Social media posts</h2>
    <p>Posts on Chess Labs' Bluesky, Instagram and TikTok accounts are made automatically from the site's own content.</p>
    <h2>Liability</h2>
    <p>As far as the law allows, Chess Labs is not liable for any loss that comes from using the site.</p>
    <h2>Changes and contact</h2>
    <p>These terms can change; the date at the top changes with them. Questions: ${CONTACT}.</p>
    <p>See also the <a href="privacy.html">privacy policy</a>.</p>`));
