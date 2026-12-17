// Videos, episodes and articles by chess creators, linked from the pages they belong to. The page names
// are slugs: an opening page (or 'best', every "best openings" page) or a player page. Each link is
// [title, maker, url]; add a line here and run stamp.sh.
import { esc } from './page-shell.mjs';

const yt = (id) => `https://www.youtube.com/watch?v=${id}`, PC = 'https://www.perpetualchesspod.com/new-blog/';
export const OPENING_LINKS = {
  'queens-pawn-game-colle-system': [['The Colle System 10-Step Formula for Adult Improvers', 'The Chess Angle', yt('2w6a9zWmE9w')]],
  'london-system': [['The London System 10-Step Formula for Adult Improvers', 'The Chess Angle', yt('NBxz_sTZZW0')]],
  'french-defense-advance-variation': [['French Defense Advance Variation for Adult Improvers', 'The Chess Angle', yt('FI-yReB80uY')]],
  'nimzo-indian-defense': [['An Easy Nimzo-Indian Setup for Club Players', 'The Chess Angle', yt('LN_8Fsl7evs')]],
  'rapport-jobava-system': [['How Does a Chess Master Deal With the Jobava London?', 'ChessCoach Andras', yt('cY2ByZLOYGQ')]],
  'french-defense': [['How To Destroy The French w Your G-Pawn', 'Will Taylor Chess', yt('u8lGv2iRiW0')]],
  'sicilian-defense': [['An Attacking Masterpiece vs The Sicilian', 'Will Taylor Chess', yt('kbM-L4tDHmA')]],
  'scandinavian-defense': [["A Move 2 Mistake Crushed My Opponent's Scandi", 'Will Taylor Chess', yt('6GfgZSnjyds')]],
  'queens-gambit-declined': [["A Secret Weapon: the Queen's Gambit Declined, Vienna Variation with 5...b5", 'Martin Justesen, Say Chess', 'https://saychess.substack.com/p/a-secret-weapon-the-queens-gambit']],
  best: [
    ['Choosing the Right Chess Openings for Beginners: 3 Key Traits', 'GM Noël Studer, Next Level Chess', 'https://nextlevelchess.com/chess-openings-for-beginners/'],
    ["Should Beginners Study Chess Openings? Yes, and Here's What to Focus On", 'FM Dalton Perrine, Chess Chatter', 'https://chesschatter.substack.com/p/should-beginners-study-chess-openings'],
    ['FM Nate Solon on the right way to learn openings', 'Perpetual Chess Podcast', `${PC}2025/2/25/ep-423-fm-nate-solon-on-the-right-way-to-learn-openings-the-fundamental-flaw-of-chess-puzzles-and-what-he-is-working-on-and-planning-for-2025-nbsp`],
    ['The Best Way to Learn ANY Chess Opening', 'ChessCoach Andras', yt('V1asigT7rbw')],
  ],
};
export const PLAYER_LINKS = {
  'anish-giri': [
    ['Hikaru, Daniel and Sindarov: interview in Russian, November 2026', 'Chess with Mustreader', yt('ZUsx0utL2MU')],
    ['Anish Giri is Changing how we prepare for chess', 'ChessCoach Andras', yt('MDQw3FarkSs')],
  ],
  'daniil-dubov': [['100 Games vs an Amateur: interview, September 2026', 'Chess with Mustreader', yt('A8NyPSBPpi8')]],
  'oleksandr-bortnyk': [['Is Becoming a GM Worth the Sacrifice? Interview, October 2026', 'Chess with Mustreader', yt('l7P7NVSlAkY')]],
  'fabiano-caruana': [['On engines, the Candidates and the World Championship cycle, 2022', 'Perpetual Chess Podcast', `${PC}2022/8/30/ep-294-ep-294-gm-fabiano-caruana-on-engines-the-evolution-of-chess-the-candidates-tournament-and-the-world-championship-cycle`]],
  'levon-aronian': [['On the Global Chess League and promoting chess, 2023', 'Perpetual Chess Podcast', `${PC}2023/8/1/cxc2jtggkuy33ur60qm2r2a2lyeo6x`]],
  'levy-rozman': [['On renewing the GM title pursuit, 2024', 'Perpetual Chess Podcast', `${PC}2024/5/28/ep-384-im-levy-rozman-gothamchess-on-renewing-his-gm-title-pursuit-lessons-learned-from-his-first-attempt-and-what-we-need-to-do-to-improvenbsp`]],
  'jesse-kraai': [['On tournament fears, fitness and ChessDojo, 2025', 'Perpetual Chess Podcast', `${PC}2025/9/2/ep-449-gm-jesse-kraai-on-confronting-tournament-fears-mental-and-physical-fitness-and-whats-next-for-him-and-chessdojo`]],
  'danny-rensch': [['On combating cheats and the future of chess, 2025', 'Perpetual Chess Podcast', `${PC}2025/4/1/ep-428-im-danny-rensch-of-chesscom-combating-cheats-and-charting-chesss-future`]],
  'dina-belenkaya': [['On recent tournaments and a new chess school, 2025', 'Perpetual Chess Podcast', `${PC}2025/2/18/ep-422-wgm-dina-belenkaya-on-her-recent-tournies-her-continued-social-media-growth-and-the-vision-behind-her-new-chess-school`]],
  'james-canty': [['On staying motivated and the IM title, 2023', 'Perpetual Chess Podcast', `${PC}2023/1/17/ep-313-fm-james-canty-on-staying-motivated-and-his-grind-toward-the-im-title-and-beyond`]],
  'hans-niemann': [['On a rapid climb up the rankings, 2022', 'Perpetual Chess Podcast', `${PC}2022/3/22/ep-271-ep-271-gm-hans-niemann-on-his-rapid-climb-up-the-chess-rankings-and-whats-next-for-him-in-2022`]],
  'andrew-tang': [['Interview, 2021', 'Perpetual Chess Podcast', `${PC}2021/9/21/episode-244-gm-andrew-tang`]],
  // The creators themselves: their own channel, podcast or newsletter.
  'greg-mustreader': [['Chess with Mustreader', 'YouTube', 'https://www.youtube.com/@MustreaderChess']],
  'andras-toth': [['ChessCoach Andras', 'YouTube', 'https://www.youtube.com/@ChessCoachAndras']],
  'will-taylor': [['Will Taylor Chess', 'YouTube', 'https://www.youtube.com/@willtaylorchess']],
  'noel-studer': [['Next Level Chess', 'Blog and newsletter', 'https://nextlevelchess.com/']],
  'ben-johnson': [['Perpetual Chess', 'Podcast', 'https://www.perpetualchesspod.com/']],
  'dalton-perrine': [['Chess Chatter', 'Newsletter', 'https://chesschatter.substack.com/']],
  'martin-justesen': [['Say Chess', 'Newsletter', 'https://saychess.substack.com/']],
};
export const linkList = (links) => links?.length ? `<ul class="cr-links">${links.map(([title, who, url]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(title)}</a><small>${esc(who)}</small></li>`).join('')}</ul>` : '';
// A name that fits no page would leave a link nowhere, unseen.
export const checkLinks = (links, slugs) => { for (const k of Object.keys(links)) if (k !== 'best' && !slugs.includes(k)) throw new Error(`creators.mjs: no page called ${k}`); };
