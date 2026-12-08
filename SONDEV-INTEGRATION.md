# Sondev V5.1 integration — staged, not deployed

This draft PR contains integration tooling, not the complete Sondev application yet. The local ZIP cannot be transferred through the current GitHub connector. Do not merge until the full application and its binary assets are imported and validation is green.

## Import the exact release

Download the original `Sondev-V5.1-React-SPA.zip` from the project conversation. Its SHA-256 is `a0c1562667b0a36d8036790c5214edc5f74e7b4ee0c7838de18f487671a07977`.

```sh
git clone https://github.com/sondregiav/portfolio.git
cd portfolio
git switch redesign/sondev-spa
python3 scripts/import-sondev-spa.py ~/Downloads/Sondev-V5.1-React-SPA.zip
npm install --package-lock-only
npm ci
npm test
npm run build
npx playwright install chromium
node scripts/ci-browser.mjs
git status
git diff --stat
git add -A
git commit -m "Integrate Sondev V5.1 React SPA and assets"
git push origin redesign/sondev-spa
```

The import helper requires a clean working tree and the designated branch, preserves existing public assets (including the Nordlys screenshot), overlays the exact release, removes the known obsolete Vite/ESLint configuration and styles, and adds a pinned test-only Playwright dependency. The original illustrative Nordlys project preview is unchanged. Inspect the diff before committing. It does not push, merge, or deploy automatically.

The validation workflow checks import completeness, installs the lockfile, runs routing tests and the production build, and tests all 14 routes in Chromium against a local static server emulating the GitHub Pages project path and fallback. Real hosted GitHub Pages behavior remains a staging check. No deployment step is included. The existing main deployment workflow is unchanged.

## Release gates

- Full V5.1 source and assets imported.
- Lockfile generated and committed.
- CI passes routing, production build, and browser smoke tests.
- Review the actual Nordlys screenshot replacement, contact behavior, accessibility, and production performance before approving a merge.
