# Candy Rush — Web Edition 🍭

The browser version of **Candy Rush**, ThatLadyBear's candy endless-runner.
Play it online — no install needed:

**▶ https://solo23cute.github.io/Candy-Rush-web/**

## What it is

Candy Rush was built Android-first (Kotlin), so unlike SpriteHollow and
Puffle Rush it had no web version hiding inside the app. This is a fresh
HTML/JavaScript build in the same web-engine pattern as Puffle Rush's web
runner, with Candy Rush's own glossy frosting look — and Candy's real data
carried over from the Android catalog (v1.4.52):

- **1,551 levels** — the full Android level catalog, same names and order
- **221 candy worlds** — every theme with its real palette and physics
  (gravity/jump flavours included)
- **436 pets** — 47 Candy natives + 377 SpriteHollow Puffle Book pets +
  12 alien puffles, all buyable and equippable in the Collection
- **31 trails** — sprinkle/bubble/star/heart classics plus the ground-ribbon,
  fire and lightning Rush trails, painted behind your runner as you roll
- **18 runner skins**

## How to play

- ⬅️ ➡️ / A / D — switch lanes · ⬆️ / W / Space — jump
- Touch: on-screen buttons or swipe; tap the road to jump
- Collect candies 🍬 and sparks ⭐, grab power-ups (Magnet, Shield, Boost,
  Sugar Rush ×2), and reach the finish flag to unlock the next level
- Your pet runs beside you and its ability helps (magnet pull, +1 coin
  value, +10% score, higher bounce, a chance of a starting shield)
- Progress, coins and your collection save in the browser automatically

## Files

- `index.html` — the page and all screens (title, levels, shop, game, results)
- `src/data.js` — the converted Android catalog data (generated, don't hand-edit)
- `src/game.js` — the runner engine and UI
- `src/styles.css` — the glossy frosting Candy look

The Android game lives at
[solo23cute/Candy-Rush-mobile-game-](https://github.com/solo23cute/Candy-Rush-mobile-game-)
and is unchanged — this web edition is its browser sibling.
