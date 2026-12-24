# How Lovely

![A decorated Christmas tree with coloured lights in front of a curtained picture window at night, where Santa's sleigh is passing the moon. To its left, stockings hang by a stone fireplace with a basket of logs, and a ginger cat sleeps on a green armchair under a lamp.](docs/screenshot.jpg)

A quiet game about decorating a Christmas tree just the way you like it. It opens on a finished tree, and at the first touch everything falls off. Pick the ornaments up from the floor and hang them wherever you please. The tree has a sense of humour: now and then a bauble lets go, or hops to another limb. It's never quite finished. The presents under it can be moved, stacked, and shaken, but not opened.

**Play it at [colinligertwood.github.io/how-lovely](https://colinligertwood.github.io/how-lovely/).** On an iPad, open it in Safari: Share › Add to Home Screen gives it an icon and opens it full screen.

## Running it

You need Node.js 22.12 or later.

- `npm install` fetches the libraries.
- `npm run play` builds the game and serves it on port 4173, on this computer and to other devices on the same network. It prints both addresses.
- `npm run dev` serves it on port 5173 and reloads as the code changes.
- `npm test` tests the physics, the screen sizes, the clock, the radio, the fire, the cat, the snow globe, what's outside the window, and the music.
- `npm run build` puts the finished game in `dist/`, which any web server can host as it is.

GitHub Actions publishes `main` to the address above whenever it's pushed.

## How it's built

TypeScript, with [PixiJS](https://pixijs.com) for drawing and [Planck](https://piqnt.com/planck.js) for physics, built by Vite. Distances are in metres, with y pointing up from the floor.

- `src/layout.ts`: the sizes and places of the tree's limbs, the ornaments, the presents, and the furniture.
- `src/sim.ts`: the physics, with no drawing, so tests can run it. `step()` moves it on by 1/120 of a second, and `takeEvents()` returns what has happened since the last call.
- `src/presents.ts`: how the presents are held, stacked, and shaken. It's part of the simulation.
- `src/lights.ts`: the strings of lights on the tree.
- `src/room.ts`: the clock that can be set, and the floor lamp's dimmer.
- `src/radio.ts`: the radio, with its volume and its stations.
- `src/knob.ts`: a knob that's turned by dragging and switched by a tap, for the radio and the dimmer.
- `src/wind.ts`: the wind outside, with its gusts.
- `src/sleigh.ts`: when Santa's sleigh crosses the sky.
- `src/hearth.ts`: the fire, which can be poked and fed, and the basket of logs beside it.
- `src/globe.ts`: the snow globe on the bookcase.
- `src/cat.ts`: the cat on the armchair, which hears what lands on the floor, and likes to be petted.
- `src/camera.ts`: which part of the room is on screen, and how it slides.
- `src/banner.ts`: the ribbon that starts the game.
- `src/reward.ts`: what a finished tree is given: gilded words over a garland, with bells and sparkles.
- `src/lettering.ts`: the script that both are written in, drawn stroke by stroke.
- `src/daylight.ts`: the colour of the sky, the snow, and the light indoors at each time of day.
- `src/paint.ts`: paints an area of the scene once, and mixes colours.
- `src/outside.ts`, `src/interior.ts`, `src/furniture.ts`, `src/fire.ts`, `src/tree.ts`, `src/ornaments.ts`, `src/wrapping.ts`, `src/trimmings.ts`: paint the view through the window, the room, its furniture, the fire, the tree, the ornaments, the presents, and the holly and bows on them.
- `src/details.ts`: paints the wallpaper, the curtains, and everything that dresses the room for Christmas.
- `src/strokes.ts`: brushes that several of them share, such as wood, knitting, and brass.
- `src/cat-picture.ts`: paints the cat, and moves it.
- `src/sleigh-picture.ts`: paints the sleigh and its reindeer, and moves them.
- `src/firebox.ts`: paints the bricks behind the fire, and the firelight on them and on the stones around it.
- `src/shade.ts`: the shadows on the floor, and the dark that gathers on the walls.
- `src/lighting.ts`: lights the finished picture.
- `src/view.ts`: puts the painted pieces together, and moves them with the simulation.
- `src/sound.ts`: plays the radio and the fire, and makes a sound for each event with the Web Audio API.
- `src/crackle.ts`: makes the sound of the fire, a loop of low pops and cracks.
- `src/purr.ts`: makes the sound of the cat's purring.
- `src/chimney.ts`: makes the moan of the wind in the chimney.
- `src/main.ts`: connects them to the screen and to touches.

### The screen

`fitRoom()` in `src/layout.ts` fits the room to the screen. A wide screen shows all of it. On a smaller one, the ornaments stay large enough to touch and only part of the room is in view: `src/camera.ts` slides it when an empty place is dragged, or when something is carried to the side of the screen. An upright phone shows either the tree or the fire. A phone on its side shows the whole width, and slides up to the top of the tree.

### The tree

The tree is always a little taller than it's wide. `LIMBS` in `src/layout.ts` gives each limb its own height, length, slope, and stiffness, and one of them is grumpy. `fit()` in `src/sim.ts` spreads the limbs up the trunk to suit the room's height, and moves the ornaments with them when the screen is turned.

The trunk is fixed. Each limb is a stiff spring that dips a little under what it holds. An ornament hangs exactly where it's let go, from the limb whose needles are there. The lights are always on the tree. Each bulb twinkles every 12 to 28 seconds, in its own time: it slowly dims, sparkles, and steadies. Now and then a bulb goes out, and a tap lights it again.

### The opening

`dress()` in `src/sim.ts` hangs every ornament, spread evenly and differently each time. The camera starts close to the fire, crosses the room, and comes to rest with the tree in view, and a ribbon from `src/banner.ts` says "Click to start", or "Touch to start" on a touch screen. A touch while the camera is still moving hurries it. At the end of a touch after that, which is when a browser lets sound start, `undress()` makes them fall: one bauble by itself, then a shiver, then all the rest, with the star last.

### The ornaments

Most hang on a hook and swing. Some have ways of their own:

- A bird perches on top of a limb.
- A candy cane also hooks on to another ornament, and falls if that one is taken away.
- A spinner twirls when it's tapped or knocked.
- An icicle weighs so little that it's safe on the soft end of a limb.

The three hooks under the mantel, between the stockings, hold ornaments too, but those aren't on the tree.

### The presents

A held present passes in front of everything and lands on top of whatever is in its way. Each turn back and forth, if it's quick enough, is a shake, and each present has something different inside to hear. They stay inside the room.

### Mischief

`placed()` in `src/sim.ts` decides what the tree does after an ornament is hung by hand:

- On firm wood, nothing, most of the time. After every three to six ornaments there's one surprise: another ornament falls, another hops to a different limb, or the whole tree shivers.
- On the soft end of a limb, drawn paler, and half the time on the grumpy limb, there's always a small problem: the ornament slides off, or hops somewhere else, or another one falls.

Each of these moves one ornament at most, and nothing happens unless something has just been hung. The first time the tree is finished, it gets its reward. The tree card brings it again. The tree behaves itself while it's decorating itself, and once it's finished until its reward is over. After that, moving an ornament on a full tree can cause mischief like any other. A finished tree that's left alone for a while lets one ornament go.

### Music

There are five carols: "O Tannenbaum", "Deck the Halls", "Jingle Bells", "We Wish You a Merry Christmas", and "Silent Night". All are old enough that nobody owns them. They're arranged lightly for trumpets, a trombone, a tuba, and a glockenspiel, and each repeats for ever. The players take turns with the tune, changing where the words do. While the trumpet or the glockenspiel has it, the other can decorate it, mostly where the tune holds a note or breathes. After each time through come two phrases of harmony, where the trombone plays only the tune's most important notes over a slow bass.

Each song is a file in `music/`, such as `music/silent-night.mjs`, that lists its voices and who plays them. `music/arrange.mjs` turns that into notes, and has the parts that the songs share. `node music/record.mjs silent-night` records a song as `public/music/silent-night.m4a`, with its first 20 seconds in `public/music/silent-night-opening.m4a`, and writes the times to loop it between in `src/music.json`. Adding `--preview` makes a copy to listen to in `preview/`, and leaves the game's alone. Recording needs a Mac with GarageBand, whose brass sounds it uses. The glockenspiel and the church's echo are made in code. `tests/music.test.ts` checks each arrangement's voice leading and the instruments' ranges.

To add a song, write its file, record it, and add its name to `STATIONS` in `src/radio.ts`.

### The clock and the lamp

The clock over the mantel starts at the real time and keeps it. Dragging its hands sets it: once round moves the hour hand twelve hours, so twice round is a day, and a small sun or moon on its face tells morning from night. The sky, the snow, and the sun or the moon in the window follow the clock, through a December day. The dimmer on the wall works the floor lamp beside it, behind the armchair: dragging up or to the right makes it brighter, and a tap switches it off, or on again as bright as it was.

### The radio

The music plays from the radio on the mantel, which has a station for each song. Its knobs turn by dragging up or to the right. The left one, or the dial, tunes it: the needle moves from station to station, with static in between, and settles on the nearer one when it's let go. The right one sets how loud it is. A tap anywhere on the radio switches it off or on. The browser remembers its station and how loud it was left. The other sounds, and the fire's faint crackle, don't change.

A whole song takes a few seconds to decode, and then about 90 MB of memory, so only one is loaded at a time. Each song also has a short file with its first 20 seconds. `Sounds` in `src/sound.ts` keeps all of these ready, so a station plays as soon as the needle reaches it, and the whole song takes over once it has loaded.

### The fire

The fire never goes out. A tap on it is a poke: the log on top shifts, and sparks swirl up the chimney. A log can be dragged out of the basket on the hearth, which never runs out. Let go over the fire, it lands on the pile, and the fire flares, crackles more, and burns higher. Each log burns for three and a half minutes and lights the room further, and three make the fire as hot as it gets. A log let go anywhere else hops back into the basket. `Hearth` in `src/hearth.ts` keeps all of this, and `Fire` in `src/fire.ts` draws it.

The fire won't have ornaments. `swallow()` in `src/sim.ts` takes in one that's let go in the opening, and a second later `digest()` spits it out on to the rug, with a puff of soot.

### The cards

Each Christmas card beside the chimney is a secret button. The smallest screens show the first three, and wider ones show them all:

- Father Christmas brings his sleigh, at any time of day.
- The cat wakes the cat.
- The tree makes the tree decorate itself: every ornament that isn't on it flies up and hangs, with the star last, and the reward follows. `decorate()` in `src/sim.ts` does it.
- The snowman brings a hard gust of wind.
- The candles make the fire flare up.
- The bell makes the tree shiver.

On a screen that shows only part of the room, it slides to the tree when that's where the surprise is. `CARDS` in `src/layout.ts` says where they hang, and `surprises` in `src/main.ts` what each one does.

### The cat

The cat on the armchair sleeps. The simulation's `hit` and `thud` events say where on the floor something landed, and `Cat` in `src/cat.ts` hears them, softer from further away. A soft one turns its ears. A louder one makes it look up at where it fell, and a crash makes it jump. Then it nods off again, and purrs for a few seconds as it settles. When the fire spits out an ornament, it gives the player a long look.

A touch or a stroke pets the cat. It turns the ear nearer the hand, and purrs until a few seconds after the hand is gone. Petting doesn't wake it, and if it's awake, sends it back to sleep sooner.

### The snow globe

A screen that's wide enough shows a bookcase at the left of the room, with a snow globe on it. A touch swirls its snow, which sinks again over several seconds. `SnowGlobe` in `src/globe.ts` moves each flake.

### The picture

A Craftsman living room with a picture window behind the tree and a stone fireplace, in the manner of a mid-century Christmas illustration. The game has no image files apart from its icons: the code paints every piece with brush strokes on a canvas, with `paint()`, when the game starts and when the screen changes size. After that the pieces are only moved. The random numbers behind the strokes are seeded, so the picture is the same every time.

Everything is painted in full daylight. `Lighting` then multiplies the picture by a second, coarser one of only the light: the daylight's colour, brightened around the fire, the floor lamp, the moon, and each bulb. Soft halos are added on top, and then the weave of a canvas.

Depth comes from light and shadow, and everything is painted straight on. `Shade` in `src/shade.ts` darkens the walls under the ceiling, at the sides of the room, along the floor, and beside the chimney. The furniture, the tree, and the presents each throw one shadow away from the fire, which sways with the flames, and one away from the floor lamp, which follows its dimmer. `Firelight` in `src/firebox.ts` lights the bricks behind the fire, the edges of the stones that face it, the hearth, and the bottom of the mantel. It brightens and dims as the fire burns.

What's outside the window is painted in white, and tinted for the time of day.

### Outside the window

The snow falls on the wind. `Wind` in `src/wind.ts` is a light breeze, with a gust every so often that crosses the window from left to right. A gust carries the flakes along with it, brings more of them, and lifts powder off the hills. `Snowfall` in `src/outside.ts` draws them.

A gust reaches the chimney just before the window. The chimney moans, louder and higher in a harder gust, and the draft draws the fire up: the flames stand taller and move faster, sparks fly up, and it crackles more and lights the room further until the gust dies down.

After dark, Santa and his reindeer now and then fly across the sky in silhouette, past the moon if it's high enough. `Sleigh` in `src/sleigh.ts` says when: the first time after 20 to 45 seconds of darkness, and then every two to four minutes.

## Licence

The code and the pictures are under the MIT licence: see `LICENSE`. The recordings of the music aren't covered by it: see `NOTICE`.

## Issues

Bug reports and ideas are welcome as issues; pull requests aren't accepted for now. See `CONTRIBUTING.md`, and `SECURITY.md` for reporting a security problem.
