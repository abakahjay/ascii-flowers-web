# CLAUDE.md — ascii-flowers-web

"Made with love for BabyGoldy": an animated bouquet where every petal is a text character.
Plain HTML/CSS/JS, no build step, no dependencies. Open `index.html` in a browser to run it.

## Files
- `index.html` – heading "Made with love for BabyGoldy ❤", canvas stage, controls, footer link
  "Abakah Joshua" → https://portfolio-8jmo.onrender.com (address taken from FullBackendd's CORS list).
- `favicon.svg` (pink five-petal flower on the dark bg) + `favicon-32.png` / `apple-touch-icon.png`
  fallbacks rendered from it with headless Chrome (the iOS one has square corners).
- `style.css` – dark theme, pink accent `#ffb6c1`, monospace type, reduced-motion support.
- `app.js` – everything else:
  - Grid `COLS=120 × ROWS=58` of `7×14`px cells drawn with `fillText` on one canvas.
  - `makeBouquet(count, seed)` – builds a 3D point cloud modelled on a TikTok bouquet the user
    shared (@alishsharma, "bouquet3d.py"): `count` heads on a golden-angle dome (cosmos/daisy/
    sunflower types + every 4th a tulip), green leaves round the rim, striped cream paper cone,
    pink ribbon + bow, stems below.
  - `renderBouquet(b, t)` – spins it round Y, tilts, projects with a z-buffer and shades with
    ` .,-~=+*#%@`; heads bloom in with ease-out-back.
  - `renderMedia()` – photo / video / webcam → colour ASCII (the "Turn a photo…" panel).
  - Music: "Ribs" by Lorde via the Spotify iFrame API (track `2MvvoeRt8NcOXWESkxWn3g`), loaded on
    page open; browsers block sound until a gesture, so it starts on the first click/tap/key
    anywhere (a "tap anywhere" hint shows meanwhile). `#music` toggles play/pause. Lorde's YouTube uploads block embedding (error 150). Full song only
    for visitors signed in to Spotify, otherwise a preview. Never host the audio file itself.
  - URL params: `?to=Name&n=13&seed=123` (n 5–15; Copy link builds this). Note defaults to "BabyGoldy".

## Status (2026-11-26)
- On GitHub (public): https://github.com/abakahjay/ascii-flowers-web – `main` tracks `origin/main`.
- Live on Render (free static site, auto-deploys on push to `main`): https://ascii-flowers-web.onrender.com
  – service `srv-dc4431vlk1mc739ild10`, no build command, publish directory `.`.
- Checked in headless Chromium: renders, no console errors.
- Also published as a private Claude artifact (webcam mode doesn't work inside that sandbox; it does from the local file).

## Ideas for next
- Add the live link to the portfolio.
- Add `<meta property="og:image">` with a screenshot so the shared link previews nicely.
- Optional music toggle, or a typed message that appears letter by letter.

## Skills
- `/production-ready-app` (file: `../skills/production-ready-app/SKILL.md`) – section D (SEO) and E (accessible UI) apply if this goes live.

## Production hardening (2026-11-28)

`index.html` has a CSP `<meta>`: only `app.js` and Spotify's player may run (Spotify's iframe API needs `unsafe-eval`; without it the player silently fails). Tested in headless Chromium: the player loads, an XSS payload in `?to=` renders as text, 0 violations. If you add a new external script or embed, add its host there.
