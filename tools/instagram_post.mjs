// Posts the trap of the day to Instagram: the trap's share picture with a caption, through the Instagram Graph API
// (instagram_api.mjs). Not scheduled: the traps go out through Later. DRY_RUN=1 only prints.
import { ready, refresh, publish } from './instagram_api.mjs';
const SITE = 'https://chesslabs.gg';
const { DRY_RUN } = process.env;

const html = await (await fetch(`${SITE}/traps/daily.html`)).text();
const traps = JSON.parse(html.match(/id="daily-data">([\s\S]*?)<\/script>/)[1]);
const t = traps[(+process.env.DAY || Math.floor(Date.now() / 864e5)) % traps.length], moves = t.moves.split(' ');
const me = t.side === 'w' ? 'White' : 'Black', them = t.side === 'w' ? 'Black' : 'White';
const prize = t.win.split(":")[0], goal = prize === "mate" ? "mate" : prize.startsWith("a winning") ? `get ${prize}` : `win ${prize}`;
const slip = `${Math.floor(t.slip / 2) + 1}${t.slip % 2 ? '...' : '.'}${moves[t.slip]}??`;
const image_url = `${SITE}/img/ig/traps-${t.slug}.png`;
const caption = `Trap of the day: the ${t.name}. ${them} just played ${slip}\n\n${me} to move and ${goal}. Can you find it? Answer in the comments, then play it on the board: link in bio (chesslabs.gg/traps/daily).\n\n#chess #chesspuzzle #chesstraps #chessopenings #chesstactics #schack`;
console.log(caption);
if (DRY_RUN) process.exit(0);
if (!ready()) process.exit(0);
await refresh();
await publish({ image_url, caption });
