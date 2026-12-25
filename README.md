# Ninefold Quest

A roguelike sudoku: play digit cards from your hand onto the board, score **chips × mult**, beat rising targets, and collect relics that bend the rules.

## Play

Open `index.html` in any modern browser. No server or dependencies.

## Rules

- Tap a card, then the cell where that digit belongs. Wrong placement: lose a heart and the card.
- Clear a round by reaching its target score. The board does not need to be finished.
- Streaks and completed rows, columns and boxes raise your score.
- A run is 6 antes of 3 rounds; the third is a boss with a special rule.
- Between rounds, buy relics (permanent effects), tonics (one-use) and special cards.
- Each correct number sends your adventurer to defeat a monster. Cleared rounds open treasure chests, and trophies unlock outfits.

Every puzzle is solvable with singles only, so you never have to guess.

## Develop

    npm test           # engine tests
    npm run build      # src/ -> index.html
    npm run simulate   # balance check with a bot

`src/engine.js` holds the rules (no DOM), `src/ui.js` the interface. Relics, tonics and bosses are plain objects at the top of the engine.

## Android

Every push to `main` builds an APK with GitHub Actions and attaches it to a new entry under **Releases**. To build locally (Android SDK and Gradle 8.11+ required): `gradle -p android assembleDebug`.

These are debug builds. CI keeps the signing key in the Actions cache so new builds install over old ones. GitHub drops a cache unused for 7 days; after that, copy a backup code (Save / Load), uninstall, install and restore it.
