// The meme of the moment (meme_of_day.mjs) to Instagram: always as a story, and the midday one, with a drawing, also as a post. Run by bluesky.yml.
// The pictures are read from the live site, so they must be deployed. DRY_RUN=1 only prints.
import { meme } from './meme_of_day.mjs';
import { ready, refresh, publish } from './instagram_api.mjs';
const base = 'https://chesslabs.gg/img/memes/', { DRY_RUN, EVENING } = process.env;
const caption = `${meme.text} 😅\n\nTag the chess friend who does this.\n\nSee your own habits from your Lichess or Chess.com games, free: chesslabs.gg\n\n#chess #chessmemes #chessplayer #chesshumor #schack`;
console.log(meme.file, '\n' + caption);
if (!DRY_RUN && ready()) {
  await refresh();
  await publish({ media_type: 'STORIES', image_url: `${base}story/${meme.file}` });
  if (!EVENING) await publish({ image_url: base + meme.file, caption });
}
