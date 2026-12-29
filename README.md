# Ninefold Quest

A roguelike sudoku: play digit cards from your hand onto the board, score **chips × mult**, beat rising targets, and collect relics that bend the rules.

## Play

Open `index.html` in any modern browser. No server or dependencies.

## Modes

**Quest:** tap a card, then the square where that digit belongs. Reach the target score to clear each round (6 antes of 3 rounds, the third a boss). Chips charge your active powers and are banked for permanent Armory upgrades. After each round, draft one of three rewards of varying rarity.

**Classic Sudoku:** Easy, Medium, Hard or Extreme. Fill the whole board with 5 hearts, one free hint and one perk picked from three.

**Race:** up to 8 players share a room code and solve the same boards against one clock. The most squares solved wins.

**Word Hunt (bonus):** a newspaper-style word search on three difficulties.

**High scores:** weekly and all-time boards for every mode. Scores are reported by the game itself, so treat them as friendly competition rather than cheat-proof.

The online parts use a small Cloudflare Worker (`server/worker.js`, Durable Objects) at `ninefold.cristeara.workers.dev`.

Every sudoku has exactly one solution. Easy, Medium and Quest boards need only simple singles; Hard also needs pairs and box-line logic; Extreme goes beyond that.

## Develop

    npm test           # engine tests
    npm run build      # src/ -> index.html
    npm run simulate   # balance check with a bot

`src/engine.js` holds the rules (no DOM), `src/ui.js` the interface. Relics, tonics and bosses are plain objects at the top of the engine.

## iPhone and iPad

The game is also an installable web app. Turn on GitHub Pages once (**Settings → Pages → Source: GitHub Actions**; free plans need the repository to be public), then run **Actions → Deploy web app**. On the iPhone, open the site in Safari, tap **Share**, then **Add to Home Screen**. It runs full screen and works offline.

To move a Quest run between phones, use a backup code (Save / Load).

## Android

Every push to `main` builds an APK with GitHub Actions and attaches it to a new entry under **Releases**. To build locally (Android SDK and Gradle 8.11+ required): `gradle -p android assembleDebug`.

These are debug builds. CI keeps the signing key in the Actions cache so new builds install over old ones. GitHub drops a cache unused for 7 days; after that, copy a backup code (Save / Load), uninstall, install and restore it.
