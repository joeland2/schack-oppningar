// Starts the Bluesky posts on time: GitHub's own schedule ran 15-21 hours late. Each cron starts .github/workflows/bluesky.yml with its slot.
// Deploy: cd workers/post-timer && npx wrangler deploy. Needs the secret GH_TOKEN: a fine-grained GitHub token for this repo only, Actions: read and write.
const SLOTS = { '0 9 * * *': 'morning', '0 11 * * MON': 'week', '0 13 * * *': 'meme', '0 17 * * *': 'evening' };
export default {
  async scheduled({ cron }, env) {
    const r = await fetch('https://api.github.com/repos/joeland2/schack-oppningar/actions/workflows/bluesky.yml/dispatches', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'post-timer' },
      body: JSON.stringify({ ref: 'main', inputs: { slot: SLOTS[cron] } }),
    });
    if (!r.ok) throw new Error(`${cron}: GitHub ${r.status} ${await r.text()}`);
  },
};
