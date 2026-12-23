# How Lovely

A quiet game about decorating a Christmas tree just the way you like it. Take ornaments out of the crates and hang them wherever you please. The tree has a sense of humour: now and then a bauble lets go, or hops to another limb. It's never quite finished.

This is a prototype: plain shapes and simple sounds, for trying out how the tree feels to decorate.

## Running it

You need Node.js 22 or later.

- `npm install` fetches the libraries.
- `npm run play` builds the game and serves it on port 4173, on this computer and to other devices on the same network. It prints both addresses.
- `npm run dev` serves it on port 5173 and reloads as the code changes.
- `npm test` tests the physics.

On an iPad, open the network address in Safari. Share › Add to Home Screen gives it an icon and opens it full screen.

## How it's built

TypeScript, with [PixiJS](https://pixijs.com) for drawing and [Planck](https://piqnt.com/planck.js) for physics, built by Vite. Distances are in metres, with y pointing up from the floor.

- `src/layout.ts`: the sizes of the tree, the ornaments, and the crates.
- `src/sim.ts`: the physics, with no drawing, so tests can run it. `step()` moves it on by 1/120 of a second, and `takeEvents()` returns what has happened since the last call.
- `src/view.ts`: draws the simulation.
- `src/sound.ts`: plays the music, and makes a sound for each event with the Web Audio API.
- `src/main.ts`: connects them to the screen and to touches.

### The tree

The tree is as tall as the screen, and its longest limbs reach past the sides. `fit()` in `src/sim.ts` spreads the limbs up the trunk to suit, and moves the ornaments with them when the screen is turned. The floor is just below the bottom of the screen.

The trunk is fixed. Each limb is a stiff spring that dips a little under what it holds. An ornament hangs exactly where it's let go, from the limb whose needles are there.

### Mischief

`placed()` in `src/sim.ts` decides what the tree does after an ornament is hung by hand:

- On firm wood, nothing, most of the time. After every three to six ornaments there's one surprise: another ornament falls, another hops to a different limb, or the whole tree shivers.
- On the soft end of a limb, drawn paler, there's always a small problem: the ornament slides off, or hops somewhere else, or another one falls.

Each of these moves one ornament at most, and nothing happens unless something has just been hung. A finished tree is left alone for a while, then lets one ornament go.

### Music

"O Tannenbaum", a traditional melody, plays all the time, arranged lightly for a few brass instruments and a glockenspiel, with a little organ. The players take turns with the tune. Before each chorus come two phrases of harmony, where the trombone or horn plays only the tune's most important notes over a slow bass. The game loops `public/music.m4a`, between the times given in `src/music.json`.

`node music/record.mjs` makes both files from the arrangement in `music/score.mjs`. It needs a Mac with GarageBand, whose brass sounds it uses. The organ, the glockenspiel, and the church's echo are made in code. `tests/music.test.ts` checks the arrangement's voice leading and the instruments' ranges.

### Icon

`icon.svg` is the source of `public/icon-512.png` and `public/icon-180.png`.
