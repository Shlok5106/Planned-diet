# Planned Diet – planneddiet.online

Static website: no server, no login, no database. Every visitor's plan, logs and
streak are saved only in their own browser (localStorage key `planned-diet.v2`).

## Files
- `index.html` – the whole site: layout, styles, page sections
- `js/app.js` – questionnaire, plan generator, dashboard, recipes, history, profile, print sheet
- `js/fx.js` – motion and the home-page demos (GSAP, ScrollTrigger, SplitText, DrawSVG, ScrambleText, Lenis)
- `js/vendor/` – the animation libraries, shipped with the site so nothing loads from other servers
- `js/recipes*.js` – the recipe library (411 recipes: 347 vegetarian, 172 Jain)
- `js/recipe-images.js` – optional recipe photos (see below)
- `assets/` – logo (SVG + PNG app icon) and the link-preview image
- `CNAME` – tells GitHub Pages the domain is planneddiet.online
- `robots.txt`, `sitemap.xml` – for search engines
- `404.html` – "page not found" that sends people home

## Deploy (GitHub Pages)
The repo `Shlok5106/Planned-diet` is published by GitHub Pages from `main` / root.
1. Commit and push to `main`.
2. GitHub rebuilds the site in 1–2 minutes (Actions tab shows "pages build and deployment").
3. Open https://planneddiet.online and press Ctrl + Shift + R to skip the old cached copy.

DNS (already set): four `A` records on `@` → 185.199.108.153 / .109.153 / .110.153 / .111.153,
and `CNAME www → shlok5106.github.io`. Settings → Pages → "Enforce HTTPS" should be ticked.

## Roll back
Every change is a commit, so going back is safe:
- On GitHub: open the commit list, find the last good commit, and use "Revert" on the bad one.
- Or in a terminal:
  ```
  git log --oneline          # find the bad commit
  git revert <commit-id>     # makes a new commit that undoes it
  git push
  ```
The site is back to the previous version 1–2 minutes later.

## Recipe photos (optional)
Put a photo in `assets/recipes/` (JPG/WebP, ~800×600, under 150 KB) and add a line to `js/recipe-images.js`:
`rec_veg_001: 'assets/recipes/pesarattu.jpg',`

## Security notes
- No API keys, passwords or secrets exist anywhere in this code.
- A Content Security Policy in `index.html` only allows scripts from this site and fonts from Google Fonts.
  If you ever add analytics or another script, add its domain to that policy.
