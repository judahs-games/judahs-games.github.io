# Judah's Games

The website at [judahgames.com](https://judahgames.com): free games made by Judah and his dad.

## What is here

| Path | What it is |
| --- | --- |
| `index.html` | The home page with one tile per game |
| `monster-hunt/` | Judah's Monster Hunt |
| `scavenger-hunt/` | Monster Scavenger Hunt |
| `monster-brawl/` | Monster Brawl |
| `run-away/` | Run Away: the page, its scripts in `js/`, the 3D library `three.min.js`, monster pictures in `img/` and the home page tile art |
| `assets/` | Home page art, icons and the Titan One font |
| `404.html` | The page people see for a wrong address |
| `CNAME` | Tells GitHub Pages the site lives at judahgames.com |

## How the site is published

GitHub Pages serves the `main` branch. Anything pushed to `main` is live a minute or two later.

## How to add a game

1. Make a new folder named for the game, with the game's page saved as `index.html` inside it. Put any pictures the game needs in the same folder.
2. Copy one of the `<li>` blocks in `index.html`, point its link at the new folder, and change the name, the one line about the game and the three pictures.
3. Push to `main`.

Each game saves its progress in the browser under its own key, so give a new game a new key.
