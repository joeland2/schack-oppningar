# Automatisk marknadsföring: det du gör en gång

Varje dag kl 10 svensk tid (09:00 UTC) postar GitHub Actions följande:

| Var | Vad |
|---|---|
| Bluesky | Dagens fälla: bild, text och länk till chesslabs.gg/traps/daily |
| Instagram (bildinlägg) | Dagens fälla, samma bild |
| Instagram Reels | En fällvideo från `videos/`, en ny varje dag |
| TikTok | Samma fällvideo |

En plattform som saknar nycklar hoppas över. Bara det du har satt upp postas.

Nycklarna läggs som **secrets** i GitHub. Jag (Claude) ser dem aldrig. Kör så här i Terminal från projektmappen, en rad per nyckel. Den frågar efter värdet och du klistrar in det:

```bash
gh secret set NAMN_PÅ_NYCKELN
```

Det går också att göra via webben: github.com/joeland2/schack-oppningar → Settings → Secrets and variables → Actions → New repository secret.

---

## Steg 1: Bluesky (5 min)

1. Gå till bsky.app och skapa ett konto, till exempel `chesslabs.bsky.social`.
   - Vill du ha `@chesslabs.gg` som namn kan du ordna det senare under Settings → Account → Handle → "I have my own domain".
2. Lägg in profilbild och bio:
   - Profilbild: `img/` eller loggan.
   - Bio: "Chess openings, traps and your play style. Free. chesslabs.gg"
3. Gå till Settings → Privacy and security → App passwords → Add App Password, döp det till "github" och kopiera lösenordet.
4. Spara de två nycklarna i Terminal:
   ```bash
   gh secret set BSKY_HANDLE
   ```
   (värde: `chesslabs.bsky.social`)
   ```bash
   gh secret set BSKY_APP_PASSWORD
   ```
   (värde: app-lösenordet från punkt 3)
5. Klart. Provkör enligt steg 4 längst ner.

---

## Steg 2: Instagram, bild och Reels (cirka 30 min)

Instagram tillåter bara automatiska inlägg från **Business- eller Creator-konton** som är kopplade till en **Facebook-sida**.

1. **Instagram-konto:** skapa ett konto i appen, till exempel `chesslabs.gg`.
   - Gå till Inställningar → Kontotyp och verktyg → Byt till professionellt konto → Creator → välj kategorin "Education" eller "Games".
   - Lägg `https://chesslabs.gg/traps/daily` som länk i bion. Bildtexterna hänvisar dit.
2. **Facebook-sida:** gå till facebook.com/pages/create och skapa sidan "Chess Labs".
   - Öppna sidans Inställningar → Länkade konton → Instagram och koppla Instagram-kontot.
3. **Meta-app:** gå till developers.facebook.com → My Apps → Create App.
   - Välj "Other" → "Business" och döp den till "Chess Labs poster".
   - I appen, välj Add product → **Instagram** → "API setup with Facebook login".
4. **Token som aldrig går ut:**
   - Gå till business.facebook.com → Inställningar (kugghjulet) → Användare → **Systemanvändare** → Lägg till, döp den till "poster" med rollen Admin.
   - Klicka "Tilldela tillgångar":
     - Appen "Chess Labs poster": full kontroll.
     - Facebook-sidan "Chess Labs": full kontroll.
     - Instagram-kontot: full kontroll.
   - Klicka "Generera ny token", välj appen och sätt **Utgångsdatum: Aldrig**. Bocka i:
     - `instagram_basic`
     - `instagram_content_publish`
     - `pages_show_list`
     - `pages_read_engagement`
     - `business_management`
   - Kopiera token.
5. **Instagram-id:** kör i Terminal och byt `TOKEN` mot din token:
   ```bash
   curl -s "https://graph.facebook.com/v21.0/me/accounts?fields=name,instagram_business_account&access_token=TOKEN"
   ```
   Siffran vid `"instagram_business_account":{"id":"..."}` är ditt id.
6. Spara nycklarna:
   ```bash
   gh secret set IG_USER_ID
   ```
   ```bash
   gh secret set IG_TOKEN
   ```

---

## Steg 3: TikTok (cirka 30 min, och sedan väntetid på TikToks granskning)

TikTok tillåter automatiska inlägg via sitt Content Posting API. **Tills TikTok har granskat appen blir inläggen privata** (bara du ser dem). Efter godkännandet blir de offentliga automatiskt, utan att något i koden ändras.

1. Skapa TikTok-kontot i appen, till exempel `chesslabs.gg`, och sätt `chesslabs.gg` som länk i bion.
2. Gå till developers.tiktok.com, logga in med samma konto → Manage apps → **Connect an app**.
   - Namn: "Chess Labs". Kategori: Education.
   - **Terms of Service URL** och **Privacy Policy URL** krävs. Använd `https://chesslabs.gg/terms` och `https://chesslabs.gg/privacy`.
   - Platform: **Web**, med Website URL `https://chesslabs.gg`.
3. Under **Products** lägger du till **Login Kit** och **Content Posting API**.
   - Under Content Posting API slår du på **Direct Post**.
   - Under Login Kit sätter du Redirect URI till `https://chesslabs.gg/`.
4. Under **Scopes** bockar du i `user.info.basic` och `video.publish`.
5. Kopiera **Client key** och **Client secret** från appens sida och spara dem:
   ```bash
   gh secret set TIKTOK_CLIENT_KEY
   ```
   ```bash
   gh secret set TIKTOK_CLIENT_SECRET
   ```
6. **Ge appen rätt att posta på ditt konto:**
   - Öppna den här adressen i webbläsaren och byt `KEY` mot din Client key:
     ```
     https://www.tiktok.com/v2/auth/authorize/?client_key=KEY&scope=user.info.basic,video.publish&response_type=code&redirect_uri=https%3A%2F%2Fchesslabs.gg%2F&state=x
     ```
   - Godkänn. Du hamnar på chesslabs.gg med `?code=...` i adressfältet. Kopiera allt mellan `code=` och `&`.
   - Kör i Terminal inom 5 minuter och byt KEY, SECRET och CODE:
     ```bash
     curl -s -X POST https://open.tiktokapis.com/v2/oauth/token/ -H 'Content-Type: application/x-www-form-urlencoded' --data-urlencode client_key=KEY --data-urlencode client_secret=SECRET --data-urlencode "code=$(python3 -c 'import urllib.parse,sys;print(urllib.parse.unquote(sys.argv[1]))' 'CODE')" -d grant_type=authorization_code --data-urlencode redirect_uri=https://chesslabs.gg/
     ```
   - Kopiera värdet för `"refresh_token"` och spara det:
     ```bash
     gh secret set TIKTOK_REFRESH_TOKEN
     ```
7. När du har provkört en gång och det fungerar: gå till appen på developers.tiktok.com och klicka **Submit for review**.
   - TikTok vill se en skärminspelning av hur appen postar. Spela in Actions-körningen och inlägget som dyker upp i TikTok.
   - Refresh-token gäller i ett år. Om körningen varnar "TikTok gave a new refresh token" gör du om punkt 6.

---

## Steg 4: provkör

1. Gå till github.com/joeland2/schack-oppningar → **Actions** → "Daily posts (Bluesky, Instagram, TikTok)" → **Run workflow**.
2. Öppna körningen. Varje steg visar en av följande:
   - **"posted"**: det fungerade.
   - **"skipped (MARKETING-SETUP.md, step N)"**: nycklar saknas. Gör steg N.
   - Ett felmeddelande: skicka det till Claude.

Efter det går allt av sig självt varje dag.

## Fler videor

Videorna i `videos/` roterar, en per dag. Gör så här för att lägga till fler:

1. Kör `node tools/make_trap_videos.mjs videos`. Det behöver Chrome, ffmpeg och sajten igång på localhost:8765.
2. Pusha. Bara fällor som slutar i matt blir videor.
