# How Lovely

![A Christmas tree with coloured lights in front of a picture window at night, beside a stone fireplace. Ornaments wait in a crate and on the mantel, and presents are stacked under the tree.](docs/screenshot.jpg)

A quiet game about decorating a Christmas tree just the way you like it. Take ornaments out of the crate, or from the mantel, and hang them wherever you please. The tree has a sense of humour: now and then a bauble lets go, or hops to another limb. It's never quite finished. The presents under it can be moved, stacked, and shaken, but not opened.

**Play it at [colinligertwood.github.io/how-lovely](https://colinligertwood.github.io/how-lovely/).** On an iPad, open it in Safari: Share › Add to Home Screen gives it an icon and opens it full screen.

## Running it

You need Node.js 22.12 or later.

- `npm install` fetches the libraries.
- `npm run play` builds the game and serves it on port 4173, on this computer and to other devices on the same network. It prints both addresses.
- `npm run dev` serves it on port 5173 and reloads as the code changes.
- `npm test` tests the physics, the clock, and the music.
- `npm run build` puts the finished game in `dist/`, which any web server can host as it is.

GitHub Actions publishes `main` to the address above whenever it's pushed.

## How it's built

TypeScript, with [PixiJS](https://pixijs.com) for drawing and [Planck](https://piqnt.com/planck.js) for physics, built by Vite. Distances are in metres, with y pointing up from the floor.

- `src/layout.ts`: the sizes and places of the tree's limbs, the ornaments, the presents, and the furniture.
- `src/sim.ts`: the physics, with no drawing, so tests can run it. `step()` moves it on by 1/120 of a second, and `takeEvents()` returns what has happened since the last call.
- `src/presents.ts`: how the presents are held, stacked, and shaken. It's part of the simulation.
- `src/lights.ts`: the strings of lights on the tree.
- `src/room.ts`: the clock that can be set, and the lantern's switch.
- `src/daylight.ts`: the colour of the sky, the snow, and the light indoors at each time of day.
- `src/paint.ts`: paints an area of the scene once, and mixes colours.
- `src/outside.ts`, `src/interior.ts`, `src/fire.ts`, `src/tree.ts`, `src/ornaments.ts`, `src/wrapping.ts`, `src/trimmings.ts`: paint the view through the window, the room, the fire, the tree, the ornaments, the presents, and the holly and bows on them.
- `src/lighting.ts`: lights the finished picture.
- `src/view.ts`: puts the painted pieces together, and moves them with the simulation.
- `src/sound.ts`: plays the music, and makes a sound for each event with the Web Audio API.
- `src/main.ts`: connects them to the screen and to touches.

### The tree

The tree is as tall as the screen, and its longest limbs reach past the sides. `LIMBS` in `src/layout.ts` gives each limb its own height, length, slope, and stiffness, and one of them is grumpy. `fit()` in `src/sim.ts` spreads the limbs up the trunk to suit the screen, and moves the ornaments with them when it's turned.

The trunk is fixed. Each limb is a stiff spring that dips a little under what it holds. An ornament hangs exactly where it's let go, from the limb whose needles are there. The lights are always on the tree. Now and then a bulb goes out, and a tap lights it again.

### The ornaments

Most hang on a hook and swing. Some have ways of their own:

- A bird perches on top of a limb.
- A candy cane also hooks on to another ornament, and falls if that one is taken away.
- A spinner twirls when it's tapped or knocked.
- An icicle weighs so little that it's safe on the soft end of a limb.

The hooks under the mantel hold ornaments too, but those aren't on the tree.

### The presents

A held present passes in front of everything and lands on top of whatever is in its way. Each turn back and forth, if it's quick enough, is a shake, and each present has something different inside to hear. They stay on the floor, clear of the crate.

### Mischief

`placed()` in `src/sim.ts` decides what the tree does after an ornament is hung by hand:

- On firm wood, nothing, most of the time. After every three to six ornaments there's one surprise: another ornament falls, another hops to a different limb, or the whole tree shivers.
- On the soft end of a limb, drawn paler, and half the time on the grumpy limb, there's always a small problem: the ornament slides off, or hops somewhere else, or another one falls.

Each of these moves one ornament at most, and nothing happens unless something has just been hung. A finished tree is left alone for a while, then lets one ornament go.

### Music

"O Tannenbaum", a traditional melody, plays all the time, arranged lightly for a few brass instruments and a glockenspiel, with a little organ. The players take turns with the tune. Before each chorus come two phrases of harmony, where the trombone or horn plays only the tune's most important notes over a slow bass. The game loops `public/music.m4a`, between the times given in `src/music.json`.

`node music/record.mjs` makes both files from the arrangement in `music/score.mjs`. It needs a Mac with GarageBand, whose brass sounds it uses. The organ, the glockenspiel, and the church's echo are made in code. `tests/music.test.ts` checks the arrangement's voice leading and the instruments' ranges.

### The clock and the lantern

The clock over the mantel starts at the real time and keeps it. Dragging its hands sets it: once round moves the hour hand twelve hours, so twice round is a day, and a small sun or moon on its face tells morning from night. The sky, the snow, and the sun or the moon in the window follow the clock, through a December day. The switch beside the window works the lantern that hangs from the beam.

### The picture

A Craftsman living room with a picture window behind the tree and a stone fireplace, in the manner of a mid-century Christmas illustration. The game has no image files apart from its icons: the code paints every piece with brush strokes on a canvas, with `paint()`, when the game starts and when the screen changes size. After that the pieces are only moved. The random numbers behind the strokes are seeded, so the picture is the same every time.

Everything is painted in full daylight. `Lighting` then multiplies the picture by a second, coarser one of only the light: the daylight's colour, brightened around the fire, the lantern, the moon, and each bulb. Soft halos are added on top, and then the weave of a canvas.

What's outside the window is painted in white, and tinted for the time of day.

## Licence

The code and the pictures are under the MIT licence: see `LICENSE`. The recording of the music isn't covered by it: see `NOTICE`.

## Issues

Bug reports and ideas are welcome as issues; pull requests aren't accepted for now. See `CONTRIBUTING.md`, and `SECURITY.md` for reporting a security problem.
