# Animated profile cards

The profile README is drawn as light and dark SVG cards made of contribution squares. Each card builds itself, holds, clears and builds again. No JavaScript runs in the README: all motion lives inside the SVG files.

## What is here

| File | What it is |
| --- | --- |
| `README.md` | The profile README, with light/dark pictures and links |
| `profile/config.json` | Every detail: name, role, about, stack, projects, links |
| `profile/fetch.mjs` | Fetches real GitHub numbers into `profile/data/github.json` |
| `profile/render.mjs` | Draws all cards into `profile/cards/` and writes `README.md` |
| `source-prepped.png` | Source photo used by the header card (root, already in the repo) |
| `profile/contributions.json` | Local fallback calendar data |
| `fonts/` | JetBrains Mono, downloaded in CI, subset into each SVG |
| `.github/workflows/profile-cards.yml` | Daily, manual and on profile changes |

## Keeping it fresh

The **Profile cards** workflow fetches real numbers with the built-in `GITHUB_TOKEN`, renders every card and commits only if something changed. Without `profile/data/github.json`, cards that need real stats show **Sample data**.

## Regenerating locally

```bash
npm install
# optional: needs a GitHub token
GITHUB_TOKEN=... npm run fetch
npm run render
```

To change your details, edit only `profile/config.json` and push. To change the crop of the photo, edit the `.extract(...)` values in `headerCard()` in `profile/render.mjs`.
