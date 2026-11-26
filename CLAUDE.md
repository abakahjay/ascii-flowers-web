# CLAUDE.md — ascii-flowers-web

"Made with love for BabyGoldy": an animated bouquet where every petal is a text character.
Plain HTML/CSS/JS, no build step, no dependencies. Open `index.html` in a browser to run it.

## Files
- `index.html` – heading "Made with love for BabyGoldy ❤", canvas stage, controls, footer link
  "Abakah Joshua" → https://portfolio-8jmo.onrender.com (address taken from FullBackendd's CORS list).
- `style.css` – dark theme, pink accent `#ffb6c1`, monospace type, reduced-motion support.
- `app.js` – everything else:
  - Grid `COLS=110 × ROWS=52` of `8×16`px cells drawn with `fillText` on one canvas.
  - `makeBouquet(count, seed)` – seeded layout (mulberry32); flowers in two staggered rows.
  - `renderBouquet(b, t)` – bezier stems, leaves, wrapping-paper cone + ribbon, and rose-curve heads
    shaded with the ramp ` .:-=+*#%@`; heads bloom in with ease-out-back.
  - `renderMedia()` – photo / video / webcam → colour ASCII (the "Turn a photo…" panel).
  - URL params: `?to=Name&n=7&seed=123` (Copy link builds this). The note defaults to "BabyGoldy".

## Status (2026-11-26)
- Committed locally on `main` (`c960c73`). **Not on GitHub yet** – from this folder run
  `gh repo create ascii-flowers-web --public --source . --push`
  (or create the empty repo on github.com, then `git remote add origin https://github.com/abakahjay/ascii-flowers-web.git && git push -u origin main`).
- Checked in headless Chromium: renders, no console errors.
- Also published as a private Claude artifact (webcam mode doesn't work inside that sandbox; it does from the local file).

## Ideas for next
- Deploy as a Render/Netlify/GitHub Pages static site and add it to the portfolio.
- Add `<meta property="og:image">` with a screenshot so the shared link previews nicely.
- Optional music toggle, or a typed message that appears letter by letter.

## Skills
- `/production-ready-app` (file: `../skills/production-ready-app/SKILL.md`) – section D (SEO) and E (accessible UI) apply if this goes live.
