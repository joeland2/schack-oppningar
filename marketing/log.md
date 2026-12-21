# Chess Labs marketing log

## 2026-12-21 (Monday)

- **Measurement: not possible this week.** The session's network settings block public.api.bsky.app (HTTP 403 from the proxy, DNS failure from WebFetch), so follower count and the 7-day post stats could not be read. To fix: allow public.api.bsky.app in the routine's environment network settings.
- Best/worst posts: n/a (no data).
- Change because of it: nothing data-driven. With no numbers, the new batch keeps last mix and favours the drawn formats (8 drawn: 2 each of distracted, pain, buttons, mind; 6 text, one of them a list format).
- Added 14 memes, nos. 115-128 (8 drawn, 6 text), appended to MEMES in tools/meme_pack.mjs. Rendered with headless Chrome, `node tools/meme_of_day.mjs` prints ok (36 drawn, 92 text). Checked 8 drawn and 2 story PNGs: all text fits.
