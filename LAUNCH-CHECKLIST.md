# Planned Diet – launch checklist (checked 15 Dec 2026)

✅ done and tested · 🟡 needs you · ⚪ doesn't apply (static site: no server, database, login or payments)

## 1. Project & code preparation
- ✅ Website design and UI/UX finalised (v3 redesign, light and dark scenes)
- ✅ All features and workflows work – 56 automated checks pass (quiz, plan, dashboard, recipes, history, profile, backup, print, shortcuts, home demos)
- ✅ Unused code and files removed (old animation files, rotating-word code, stale comments; only ~0.6 KB of unused CSS left)
- ✅ No console errors or warnings on any page
- ✅ No test data or dummy content shipped (home demos are clearly examples)
- ✅ Responsive at 390 px, 768 px and 1440 px, light and dark system mode
- ✅ Buttons, links and forms checked; every control has a label
- ✅ Website name, favicon and logo set (Planned Diet, SVG favicon, app icon, share image)
- ✅ Images, icons and fonts verified (Hanken Grotesk via Google Fonts, no broken images)

## 2. Frontend preparation
- ⚪ Production environment variables – none needed
- ⚪ Production API URLs – no API
- ✅ Development-only settings removed (test hooks live only in the test scripts)
- ✅ Routing and refresh: hash routes (#plan, #dashboard…) survive a refresh
- ✅ 404 page configured (404.html sends people home)
- ✅ Assets optimised: share image 44 KB, app icon 19 KB, logo is a 1 KB SVG
- ✅ Loading and error states: "Creating your plan" screen, clear quiz validation, toasts for every action
- ⚪ Production build – plain HTML/CSS/JS, nothing to build; GitHub Pages compresses files automatically

## 3. Backend preparation
- ⚪ All 10 items (server, env vars, endpoints, CORS, validation, error handling, auth, DB connections, uploads, logging) – there is no backend. Input checks happen in the browser.

## 4. Database
- ⚪ All 8 items – no database. Each visitor's data lives in their own browser; "Backup code" in Profile lets them move it.

## 5. Security
- ✅ No API keys or secrets anywhere in the code
- ✅ HTTPS works on planneddiet.online and www.planneddiet.online
- ⚪ Password hashing – no accounts
- ✅ User input is escaped before it is shown (names, dislikes, backup codes)
- ⚪ Private API routes, rate limiting, cookies/sessions, auth checks, DB access – none exist
- ✅ Security headers: Content-Security-Policy and Referrer-Policy set in the page (GitHub Pages can't send custom headers)
- 🟡 GitHub → Settings → Pages → make sure "Enforce HTTPS" is ticked

## 6. Domain & hosting
- ✅ Hosting: GitHub Pages · ✅ Domain: planneddiet.online · ✅ Connected · ✅ DNS records · ✅ SSL
- ✅ Frontend hosting set up · ⚪ Backend hosting / API domain – none
- ✅ www and non-www both load over HTTPS (GitHub redirects www to the main address)
- ✅ Production environment = the `main` branch

## 7. Performance & SEO
- ✅ Loading speed: animation libraries ship with the site, the app works before animations load
- ✅ Images compressed · ✅ Caching handled by GitHub Pages' CDN
- ⚪ Minifying our own CSS/JS – kept readable on purpose; GitHub Pages gzips them (vendor libraries are already minified)
- ✅ Page title and meta description · ✅ Open Graph and Twitter preview tags
- ✅ sitemap.xml · ✅ robots.txt · ✅ Canonical URL
- ✅ Mobile checked at 390 px
- 🟡 Analytics – optional. A privacy-friendly choice is Cloudflare Web Analytics or GoatCounter; it needs your account and a one-line change to the security policy.

## 8. Testing before launch
- ✅ Chrome · ✅ Edge (same engine as Chrome) · 🟡 Firefox and Safari – please open the site once in each (couldn't be installed in the test machine)
- ✅ Mobile layout tested · 🟡 Try it once on your real phone
- ⚪ Registration, login, password reset, payments, API, database – none exist
- ✅ All forms and validation (quiz, profile edit, backup restore)
- ✅ All navigation links · ✅ 404 page
- ✅ Accessibility basics: contrast scan in light and dark mode, keyboard support, reduced-motion mode, labels
- ✅ Final smoke test of the whole site

## 9. Post-deployment
- ✅ Live domain opens · ✅ HTTPS works · ⚪ Frontend ↔ backend – no backend
- ⚪ Production logs – none on GitHub Pages
- 🟡 After pushing v3: test the major features on the live site
- 🟡 Uptime monitoring – free option: UptimeRobot, check https://planneddiet.online every 5 minutes
- 🟡 Error monitoring – optional (for example Sentry's free plan); needs your account
- ✅ Backups – every version is kept in Git history
- 🟡 Search indexing – add the site in Google Search Console and submit sitemap.xml
- ✅ Deployment and rollback documented in README.md
