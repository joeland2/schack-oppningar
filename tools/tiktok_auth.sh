#!/bin/sh
# Connects the Chess Labs TikTok account to the posting bot, once: asks for the app's client key and secret,
# opens TikTok's authorise page, swaps the code for a refresh token, and stores all three as GitHub secrets
# (TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET, TIKTOK_REFRESH_TOKEN). Nothing is printed or saved to disk.
# Run from the repo: sh tools/tiktok_auth.sh
set -e
printf 'Client key (from developers.tiktok.com, the app page): '; read -r KEY
printf 'Client secret (hidden while you paste): '; stty -echo; read -r SECRET; stty echo; echo
URL="https://www.tiktok.com/v2/auth/authorize/?client_key=$KEY&scope=user.info.basic,video.publish&response_type=code&redirect_uri=https%3A%2F%2Fchesslabs.gg%2Ftiktok&state=chesslabs"
echo; echo "Opening TikTok. Log in as the Chess Labs account and press Authorize."
open "$URL" 2>/dev/null || echo "$URL"
echo; printf 'You land on a chesslabs.gg page showing an address. Paste that address here: '; read -r BACK
CODE=$(python3 -c 'import sys,urllib.parse as u;print(u.parse_qs(u.urlparse(sys.argv[1]).query)["code"][0])' "$BACK")
REFRESH=$(curl -s -X POST https://open.tiktokapis.com/v2/oauth/token/ -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode "client_key=$KEY" --data-urlencode "client_secret=$SECRET" --data-urlencode "code=$CODE" \
  -d grant_type=authorization_code --data-urlencode redirect_uri=https://chesslabs.gg/tiktok \
  | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d.get("refresh_token") or sys.exit("TikTok said: "+json.dumps(d)))')
printf '%s' "$KEY" | gh secret set TIKTOK_CLIENT_KEY
printf '%s' "$SECRET" | gh secret set TIKTOK_CLIENT_SECRET
printf '%s' "$REFRESH" | gh secret set TIKTOK_REFRESH_TOKEN
echo "Done: TikTok is connected. Test it with: gh workflow run bluesky.yml -f slot=evening -f only=tiktok"
