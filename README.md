# PLANNED DIET – planneddiet.online

Static website: no server, no login, no database. Upload this whole folder as it is.

## Files
- index.html – the website (layout + styles)
- js/app.js – questionnaire, plan generator, dashboard, recipes, history, profile
- js/recipes.js – original 210-recipe library
- js/recipes-veg.js – 60 extra vegetarian recipes (27 Jain)
- js/recipes-world.js – 25 international & high-protein vegetarian recipes
- js/recipes-more.js – 40 more Indian + 16 continental recipes
- js/recipe-images.js – optional recipe photos (see below)
- js/motion-fx.js – animations and interactions built on Motion (motion.dev)
- assets/logo-mark.png – logo · assets/og-image.jpg – share preview (WhatsApp, Instagram, LinkedIn)
- CNAME – tells GitHub Pages your domain is planneddiet.online
- robots.txt, sitemap.xml – help Google find the site
- 404.html – friendly "page not found" that sends people home

## Option A – Netlify (easiest)
1. app.netlify.com/drop → drag THIS folder (index.html must be directly inside).
2. Site → Domain management → Add a domain → planneddiet.online → follow Netlify's DNS steps.
3. HTTPS turns on automatically once DNS works.

## Option B – GitHub Pages (free)
1. New public repo (e.g. planned-diet) → "uploading an existing file" → drag ALL files and folders → Commit.
2. Settings → Pages → Deploy from a branch → main / (root) → Save.
3. Settings → Pages → Custom domain → planneddiet.online → Save (the CNAME file already sets this).
4. At your domain registrar, DNS records:
   - A  @  185.199.108.153
   - A  @  185.199.109.153
   - A  @  185.199.110.153
   - A  @  185.199.111.153
   - CNAME  www  YOUR-GITHUB-USERNAME.github.io
5. When the DNS check is green, tick "Enforce HTTPS".

User data (plans, streaks, logs) is stored only in each visitor's browser.

## Recipe photos (optional)
Put a photo in assets/recipes/ (JPG/WebP, ~800x600, under 150 KB) and add a line to js/recipe-images.js:
  rec_veg_001: 'assets/recipes/pesarattu.jpg',
Recipes without a photo show their illustrated plate.
