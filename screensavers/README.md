# Screensavers

29 animated screensavers that play behind your Claude Code terminal while you
type and while Claude works. Your text always stays on top and readable. They
speed up while Claude works, and a longer task ends with something special.

Install it at the prompt of a Claude Code session in a terminal:

```
/plugin install screensavers --marketplace Druthulu/claude-code-screensavers
```

Start one with `/screensaver tokyodrift`, or see them all with
`/screensaver demo`. Pictures of each are at
<https://github.com/Druthulu/claude-code-screensavers>.

## Using it

| Command | What it does |
| --- | --- |
| `/screensaver` | Turns it on or off |
| `/screensaver tokyodrift` | Picks one by name |
| `/screensaver list` | Shows all 29, with a ★ on your favorites |
| `/screensaver next` | Goes to the next one |
| `/screensaver demo` | Plays them all: 10 seconds calm, then 10 at full speed |
| `/screensaver shuffle` | Changes to another every five minutes |
| `/stars` | A shortcut to the starfield |

**Favorites.** `/screensaver favorite` adds the one you are watching, and
`/screensaver favorite pipes galaxy` adds others by name. `unfavorite` takes
them out, `favorites` shows them, and `shuffle favorites` or `shuffle all` sets
what a shuffle draws from.

**Looks and speed.** Add any of these to any command, as in
`/screensaver matrix grey warp`:

- `color` or `grey`
- `auto` speeds up while Claude works (the default), `drift` is always calm and
  `warp` always fast

**New sessions.** Nothing starts by itself until you ask for it:

- `/screensaver autoload on` starts every new session with what you have on now
- `/screensaver autoload shuffle favorites`, or any name, sets something else
- `/screensaver autoload off here` is for the project you are in alone

**The city and the garden** come in 2D and 3D (`/screensaver city 3d`), and each
grows from what you choose:

- `session`, the default: they grow with every new token Claude reads, subagents
  included, and keep growing through a compaction
- `project`: each file is a building or a plant, taller the bigger the file

`/screensaver garden timelapse` grows one from nothing in 20 seconds.

## What it needs

- Claude Code with mods. It was made and tested on version 2.1.358.
- A terminal in the fullscreen layout. `/tui` says which one you have, and
  `/tui fullscreen` switches to it.
- A font with braille characters, which most terminals fall back to by
  themselves, and true color for the best look.

It does not show in the Claude desktop app or in the VS Code chat panel, which
have no such layer to draw on. It also stays off while reduced motion or a
screen reader is on.

## What it does on your computer

The mod is plain TypeScript, with no dependencies, no network access and no
programs started. All of it runs inside Claude Code:

- **Draws** in cells the interface left blank. It never covers text, and hides
  while a dialog or a question is open.
- **Counts** the tools Claude runs and the tokens each turn reports, to light
  windows and grow gardens. It does not look at what the tools are given or
  answer, and changes nothing about them.
- **Reads** the names and sizes of your project's files, only for a city or
  garden set to `project`. It never opens a file.
- **Saves** your favorites and your settings for new sessions, with the project
  folders those are for, in the mod's own store on your computer.
- **Sends** nothing anywhere.

## The list

- `stars`: Starfield. The Windows XP classic. Goes to warp while Claude works.
- `mystify`: Mystify. Bouncing shapes with fading trails.
- `beziers`: Beziers. Looping curves that drift through the rainbow.
- `pipes`: 3D Pipes. They grow, cross, fill the screen and dissolve.
- `matrix`: Matrix code rain. Green code rain with bright heads.
- `flurry`: Flurry. Swirling streams of glowing sparks.
- `fireworks`: Fireworks. Rings, bursts and willows, with a finale when a task is done.
- `aquarium`: Aquarium. Striped fish, seaweed and bubbles.
- `maze`: 3D Maze. A walk through endless brick corridors.
- `galaxy`: Spiral galaxy. A spiral galaxy full of nebulae, tipping as it turns.
- `voyage`: Galaxy voyage. A flight past spirals, rings and nebulae.
- `blackhole`: Black hole. Light bends around it, and stars get pulled apart.
- `planets`: Solar system. All eight planets, moons, asteroids and comets.
- `wormhole`: Wormhole. Down a twisting tunnel of light.
- `aurora`: Aurora. Curtains of light over dark hills and pines.
- `storm`: Thunderstorm. Rain and branching lightning.
- `fireflies`: Fireflies. They slowly fall into step and blink as one.
- `snow`: Snowfall. It settles on the ground around a warm cabin.
- `synthwave`: Synthwave drive. A neon road toward a striped sun.
- `lava`: Lava lamp. Blobs that rise, merge and split, and change color over ten minutes.
- `dna`: DNA helix. A turning double helix that parts and closes.
- `crystal`: Crystal. The camera circles a glowing crystal and its shards.
- `airship`: Airship over the mist. A wooden airship sails over rolling mist under two moons.
- `camping`: Camping. A crackling fire, a tent and two campers under the stars.
- `tokyodrift`: Tokyo drift. Sideways down a winding mountain road, with Tokyo across the valley.
- `city`: City. A skyline that builds itself, with cranes and welders.
- `city3d`: City drive (3D). A night drive with crossings, traffic, red lights and turns.
- `garden`: Garden. Beds that grow, tended by a gardener.
- `garden3d`: Garden walk (3D). A walk between the plots behind the gardener.

## License

MIT with the Commons Clause: free to use, change and share, but not to sell. See
the `LICENSE` file. Unofficial, not made or endorsed by Anthropic.
