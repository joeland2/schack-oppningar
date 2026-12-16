// Which meme goes out now: two a day, midday one with a drawing, evening (EVENING=1) one with only text. Shared by bluesky_meme.mjs and instagram_meme.mjs. Self-check: node tools/meme_of_day.mjs
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
export const dir = new URL('../img/memes/', import.meta.url);
const memes = JSON.parse(readFileSync(new URL('memes.json', dir)));
// Counted from a fixed day, so memes added at the end of the list do not move the ones before them.
// The first 12 drawings are in Later until 10 Jan 2027, so they come last.
const START = 20803, scenes = memes.filter((m) => m.scene), DRAWN = [...scenes.slice(12), ...scenes.slice(0, 12)], TEXT = memes.filter((m) => !m.scene);
export const memeOf = (day, evening) => { const list = evening ? TEXT : DRAWN; return list[(day - START) % list.length]; };
export const meme = memeOf(+process.env.DAY || Math.floor(Date.now() / 864e5), process.env.EVENING);
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const month = (evening) => new Set(Array.from({ length: DRAWN.length }, (_, i) => memeOf(START + i, evening).file)).size;
  if (month('') !== DRAWN.length || month('1') !== DRAWN.length) throw new Error('a meme repeats too soon');
  for (const m of memes) { readFileSync(new URL(m.file, dir)); readFileSync(new URL('story/' + m.file, dir)); }
  console.log('ok:', DRAWN.length, 'drawn,', TEXT.length, 'text');
}
