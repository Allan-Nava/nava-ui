# CLAUDE.md

Instructions for Claude Code (and other AI agents) working in this repository.

## What this is

nava-ui is a small UI kit in plain CSS: design tokens and components extracted from
[allan-nava.github.io](https://github.com/Allan-Nava/Allan-Nava.github.io). Public repository,
Apache-2.0. Documentation page: <https://allan-nava.github.io/nava-ui/> (GitHub Pages, `main`,
root).

How the pieces fit is in [ARCHITECTURE.md](ARCHITECTURE.md); how to use the kit is in
[README.md](README.md). Read ARCHITECTURE.md before changing structure.

## Language

Everything in this repository is in English: code, comments, docs, commit messages, issues,
milestones.

## Layout

```
src/tokens.css        the token source: the only place where values are decided; the light
                      palette once
css/tokens.css        GENERATED from it by scripts/build-tokens.mjs, light palette twice
css/base.css          element defaults (optional layer)
css/components.css    every .nv- class
css/motion.css        the optional motion module (NV-33): built alone into dist/nava-ui.motion.css
js/nava-ui.js         optional: theme toggle, card spotlight
dist/                 built by scripts/build.sh, committed (the CDN serves it from the tag);
                      tokens.site.scss is the tokens in the site's dialect (scripts/export-site.mjs),
                      site/_nava-*.scss one partial per component section, for the site;
                      tokens.{dark,light}.json (Design Tokens) and tailwind.css /
                      tailwind.preset.cjs (Tailwind v4 / v3), by scripts/export-tokens.mjs
fonts/                Inter Variable, Latin subset, with its licence
packages/react/       @allan_nava/nava-ui-react (NV-34): typed wrappers over the classes, TypeScript,
                      an npm workspace; same version as the kit, checked by release-check.mjs
index.html            documentation page and test fixture
examples/             three page templates built only with the kit (NV-30), screenshotted whole
assets/               logo.svg (the mark), social-preview.html and the .png rendered from it
BACKLOG.md            planned work, the source of truth; ROADMAP.md is generated from it
scripts/build.sh      concatenates css/ and js/ into dist/, then minifies them with esbuild
                      (*.min.css, *.min.js; the one build dependency, pinned exact)
scripts/sizes.mjs     writes the file sizes in the README; run by build.sh
scripts/contrast.mjs  contrast of every pair, both themes
scripts/site-drift.mjs  compares tokens with the site's; site-drift.yml runs it every Monday
tests/                Playwright: screenshots (Chromium only), accessibility, behaviour and layout
                      (Chromium, Firefox, WebKit)
tests/__screenshots__/  baselines, generated on the CI runner
```

## Rules

- **Never edit `dist/` or `css/tokens.css` by hand.** Tokens are edited in `src/tokens.css`,
  components in `css/` and `js/`; then run `./scripts/build.sh` and commit sources and output
  together. CI fails when they are out of sync.
- **A colour goes in two places** in `src/tokens.css`: `:root` (dark) and
  `:root[data-theme="light"]`. `scripts/build-tokens.mjs` writes the light block a second time,
  inside `@media (prefers-color-scheme: light)`, and fails on a light token missing from `:root`.
- **Components use tokens only.** No literal colours; sizes from the spacing and type scales.
  The fixed pixel values that exist (control heights, the card thumbnail) come from the site.
- **Prefix everything**: classes `nv-`, custom properties `--nv-`, data attributes `data-nv-`.
  Classes starting with `doc-` belong to `index.html` only and are not part of the kit.
- **A new component needs five things**: the CSS, a live example in `index.html` inside an
  element with `data-demo` under an `<h3>`, its usage rules under the example (a `doc-usage`
  list: use it for, not for, your part — the accessibility left to the author), a row in the
  README component table, and new screenshot baselines. A new text and background pair also needs a line in
  `scripts/contrast.mjs`.
- **A visual change needs new baselines.** They are generated in CI, never locally:
  `gh workflow run checks.yml -f update_snapshots=true`, wait, then
  `gh run download <run-id> -n screenshots -D tests/__screenshots__` (delete the folder first)
  and commit. Look at the changed images before committing them.
- **The Playwright version is pinned twice**: `@playwright/test` in `package.json` and the
  container image tag in `.github/workflows/checks.yml`. Change them together, then regenerate
  the baselines.
- **A component with a React wrapper changes in both.** `packages/react/` renders the kit's
  markup: a changed class or ARIA attribute in `css/` or `index.html` changes there too, and
  `npm test -w packages/react` checks the markup it renders.
- **Accessibility is part of the component.** Focus visible, hover only under
  `@media (hover: hover)`, motion off under `prefers-reduced-motion`, state styled through ARIA
  attributes where one exists. Do not hide a link's only text with `display: none`.
- **Keep the docs true.** A changed fact is changed everywhere it is stated: README,
  ARCHITECTURE.md, CHANGELOG.md, `index.html`, this file.
- **Planned work goes in `BACKLOG.md`** (ids `NV-n`, never reused). `ROADMAP.md` is generated
  by `npx backlogsync roadmap` and never edited by hand; the GitHub issues and milestones
  follow the backlog on push to `main`, one way. Do not create or edit backlog issues on
  GitHub: change the file. A finished item is ticked and gets `ver=main` (or the version) in
  the same commit as the work.
- **Images made from HTML are rendered, not drawn.** `assets/social-preview.png` comes from
  `assets/social-preview.html`: change the HTML, then run the `assets` workflow
  (`gh workflow run assets.yml`), download its artifact into `assets/` and commit both. The mark
  is `assets/logo.svg`; the preview, the favicon, the README and the nav use that file.
- **The site is a separate repository** with its own rules (it is never pushed by an agent).
  Do not change it from here.

## Commands

```bash
npm ci                      # esbuild (the build) and Playwright (the tests)
./scripts/build.sh          # rebuild dist/
npm run contrast            # contrast check, no install needed
npm run drift               # compare tokens with the live site
npm run backlog             # validate BACKLOG.md and that ROADMAP.md is current
npm run roadmap             # regenerate ROADMAP.md after editing the backlog
npm ci && npx playwright install
npm test                    # every engine; one only: npx playwright test --project 'firefox-*'
npm run serve               # look at index.html on http://127.0.0.1:8000/
```

Before calling a change done: `./scripts/build.sh`, `npm run contrast`, and the `checks` workflow
green on the pushed commit. If the browser tests cannot run locally (missing system libraries),
say so and rely on CI.

## Releases

1. Move the "Unreleased" entries of `CHANGELOG.md` under a `## X.Y.Z — YYYY-MM-DD` heading.
2. Update `VERSION`, the `version` in `package.json` and in `packages/react/package.json`, and
   the version in the CDN URLs of `README.md` and `index.html`, where it is also printed at the
   top of the page.
3. `./scripts/build.sh`, then `node scripts/release-check.mjs vX.Y.Z`: it fails if any of the
   above disagrees with the tag.
4. Commit, tag `vX.Y.Z`, push the commit and the tag.

Pushing the tag runs `.github/workflows/release.yml`: the same check on the tagged files,
`dist/` rebuilt and compared, then the GitHub release with the changelog section as notes and
the `dist/` files attached. Run it by hand with a `tag` input to create or refresh the release
of an existing tag. Its npm job then publishes `@allan_nava/nava-ui` and `@allan_nava/nava-ui-react` (NV-23) through
**npm trusted publishing**: OIDC, with provenance, no token in the repository. It skips a
version already on npm.

Both packages are on npm and the setup below is done: the `NPM_TOKEN` secret is gone and a tag is
enough. It is kept for the next new package.

One-time setup, by the owner, because npm cannot trust a publisher for a package that does
not exist yet. The packages are `@allan_nava/nava-ui` and `@allan_nava/nava-ui-react`, in the owner's own npm
scope (npm refuses the bare `nava-ui` as too close to `naive-ui`) (as `@allan_nava/claimcheck`), so no npm organisation is needed.

1. Publish the first version, one of two ways:
   - from the workflow: create a granular access token on npmjs.com with read and write on
     packages (all packages, since these do not exist yet), allowed to publish without 2FA,
     store it as the repository secret `NPM_TOKEN`
     (`gh secret set NPM_TOKEN -R Allan-Nava/nava-ui`), then run `npm-bootstrap.yml`
     (`gh workflow run npm-bootstrap.yml -f dry_run=false`; with the default `dry_run` it
     uploads nothing). It publishes `main` at its current version. A release with the secret
     set publishes with it too;
   - or by hand: `npm login`, then `npm publish --access public` at the root and in
     `packages/react` (its `prepack` builds it), then release as usual: the job skips the
     versions already on npm.
2. For each package, npmjs.com → the package → Settings → Trusted Publisher → GitHub Actions:
   organisation or user `Allan-Nava` (this case exactly: npm compares it with GitHub's claim
   literally), repository `nava-ui`, workflow `release.yml`, no environment. Or
   `npm trust github <name> --repo Allan-Nava/nava-ui --file release.yml --allow-publish`.
3. Delete the `NPM_TOKEN` secret if it was used (`gh secret delete NPM_TOKEN -R Allan-Nava/nava-ui`)
   and revoke the token. While the secret exists the job uses it, with a warning.

From then on every tag publishes both, by OIDC alone. `release.yml` is part of that configuration: renaming it
breaks publishing, with an error that does not mention the filename. Do not add `registry-url`
to its `setup-node`: the `.npmrc` it writes makes npm skip the OIDC exchange.

The CDN URL contains the tag, so a release is not visible to users until the tag is pushed.
`release-drift.yml` fails when `VERSION` has had no matching tag for two hours, on push and
daily.

## Git

- Commits are authored as the repository owner, with no co-author trailer and no AI attribution
  in commits, pull requests or issues.
- Work on `main`; small, complete commits.
