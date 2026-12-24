# Screensavers for Claude Code

29 animated screensavers that play behind your Claude Code terminal while you
type and while Claude works. Your text always stays on top and readable.

<img src="media/highlights.webp" alt="Six of the screensavers playing behind a Claude Code session" width="100%">

They react to the session: things speed up while Claude is working, and a longer
task ends with something special, such as fireworks, a rainbow or a supernova.

## Install

At the prompt of a Claude Code session in a terminal:

```
/plugin install screensavers --marketplace Druthulu/claude-code-screensavers
```

Answer `y` to add the marketplace, then choose who it is for. "Install for you"
makes it available in all your projects. Or, from a shell:

```
claude plugin install screensavers --marketplace Druthulu/claude-code-screensavers
```

Then start one:

```
/screensaver tokyodrift
```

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

## The screensavers

### Driving and exploring

<table>
<tr>
<td width="50%" valign="top"><img src="media/tokyodrift.webp" alt="Tokyo drift behind a terminal session" width="100%"><br><b>Tokyo drift</b> · <code>tokyodrift</code><br>Sideways down a winding mountain road, with Tokyo across the valley.</td>
<td width="50%" valign="top"><img src="media/city3d.webp" alt="City drive (3D) behind a terminal session" width="100%"><br><b>City drive (3D)</b> · <code>city3d</code><br>A night drive with crossings, traffic, red lights and turns.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="media/garden3d.webp" alt="Garden walk (3D) behind a terminal session" width="100%"><br><b>Garden walk (3D)</b> · <code>garden3d</code><br>A walk between the plots behind the gardener.</td>
<td width="50%" valign="top"><img src="media/maze.webp" alt="3D Maze behind a terminal session" width="100%"><br><b>3D Maze</b> · <code>maze</code><br>A walk through endless brick corridors.</td>
</tr>
</table>

### The classics

<table>
<tr>
<td width="50%" valign="top"><img src="media/stars.webp" alt="Starfield behind a terminal session" width="100%"><br><b>Starfield</b> · <code>stars</code><br>The Windows XP classic. Goes to warp while Claude works.</td>
<td width="50%" valign="top"><img src="media/pipes.webp" alt="3D Pipes behind a terminal session" width="100%"><br><b>3D Pipes</b> · <code>pipes</code><br>They grow, cross, fill the screen and dissolve.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="media/mystify.webp" alt="Mystify behind a terminal session" width="100%"><br><b>Mystify</b> · <code>mystify</code><br>Bouncing shapes with fading trails.</td>
<td width="50%" valign="top"><img src="media/beziers.webp" alt="Beziers behind a terminal session" width="100%"><br><b>Beziers</b> · <code>beziers</code><br>Looping curves that drift through the rainbow.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="media/matrix.webp" alt="Matrix code rain behind a terminal session" width="100%"><br><b>Matrix code rain</b> · <code>matrix</code><br>Green code rain with bright heads.</td>
<td width="50%" valign="top"><img src="media/flurry.webp" alt="Flurry behind a terminal session" width="100%"><br><b>Flurry</b> · <code>flurry</code><br>Swirling streams of glowing sparks.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="media/fireworks.webp" alt="Fireworks behind a terminal session" width="100%"><br><b>Fireworks</b> · <code>fireworks</code><br>Rings, bursts and willows, with a finale when a task is done.</td>
<td width="50%" valign="top"><img src="media/aquarium.webp" alt="Aquarium behind a terminal session" width="100%"><br><b>Aquarium</b> · <code>aquarium</code><br>Striped fish, seaweed and bubbles.</td>
</tr>
</table>

### Space

<table>
<tr>
<td width="50%" valign="top"><img src="media/galaxy.webp" alt="Spiral galaxy behind a terminal session" width="100%"><br><b>Spiral galaxy</b> · <code>galaxy</code><br>A spiral galaxy full of nebulae, tipping as it turns.</td>
<td width="50%" valign="top"><img src="media/voyage.webp" alt="Galaxy voyage behind a terminal session" width="100%"><br><b>Galaxy voyage</b> · <code>voyage</code><br>A flight past spirals, rings and nebulae.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="media/blackhole.webp" alt="Black hole behind a terminal session" width="100%"><br><b>Black hole</b> · <code>blackhole</code><br>Light bends around it, and stars get pulled apart.</td>
<td width="50%" valign="top"><img src="media/planets.webp" alt="Solar system behind a terminal session" width="100%"><br><b>Solar system</b> · <code>planets</code><br>All eight planets, moons, asteroids and comets.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="media/wormhole.webp" alt="Wormhole behind a terminal session" width="100%"><br><b>Wormhole</b> · <code>wormhole</code><br>Down a twisting tunnel of light.</td>
<td width="50%"></td>
</tr>
</table>

### Nature

<table>
<tr>
<td width="50%" valign="top"><img src="media/camping.webp" alt="Camping behind a terminal session" width="100%"><br><b>Camping</b> · <code>camping</code><br>A crackling fire, a tent and two campers under the stars.</td>
<td width="50%" valign="top"><img src="media/aurora.webp" alt="Aurora behind a terminal session" width="100%"><br><b>Aurora</b> · <code>aurora</code><br>Curtains of light over dark hills and pines.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="media/snow.webp" alt="Snowfall behind a terminal session" width="100%"><br><b>Snowfall</b> · <code>snow</code><br>It settles on the ground around a warm cabin.</td>
<td width="50%" valign="top"><img src="media/storm.webp" alt="Thunderstorm behind a terminal session" width="100%"><br><b>Thunderstorm</b> · <code>storm</code><br>Rain and branching lightning.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="media/fireflies.webp" alt="Fireflies behind a terminal session" width="100%"><br><b>Fireflies</b> · <code>fireflies</code><br>They slowly fall into step and blink as one.</td>
<td width="50%"></td>
</tr>
</table>

### Growing with your session

<table>
<tr>
<td width="50%" valign="top"><img src="media/garden.webp" alt="Garden behind a terminal session" width="100%"><br><b>Garden</b> · <code>garden</code><br>Beds that grow, tended by a gardener.</td>
<td width="50%" valign="top"><img src="media/city.webp" alt="City behind a terminal session" width="100%"><br><b>City</b> · <code>city</code><br>A skyline that builds itself, with cranes and welders.</td>
</tr>
</table>

### Retro and fantasy

<table>
<tr>
<td width="50%" valign="top"><img src="media/synthwave.webp" alt="Synthwave drive behind a terminal session" width="100%"><br><b>Synthwave drive</b> · <code>synthwave</code><br>A neon road toward a striped sun.</td>
<td width="50%" valign="top"><img src="media/lava.webp" alt="Lava lamp behind a terminal session" width="100%"><br><b>Lava lamp</b> · <code>lava</code><br>Blobs that rise, merge and split, and change color over ten minutes.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="media/dna.webp" alt="DNA helix behind a terminal session" width="100%"><br><b>DNA helix</b> · <code>dna</code><br>A turning double helix that parts and closes.</td>
<td width="50%" valign="top"><img src="media/crystal.webp" alt="Crystal behind a terminal session" width="100%"><br><b>Crystal</b> · <code>crystal</code><br>The camera circles a glowing crystal and its shards.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="media/airship.webp" alt="Airship over the mist behind a terminal session" width="100%"><br><b>Airship over the mist</b> · <code>airship</code><br>A wooden airship sails over rolling mist under two moons.</td>
<td width="50%"></td>
</tr>
</table>

<sub>These recordings are the mod's own drawing code behind a made-up session on a
made-up C++ project, shortened to fit.</sub>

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

## Development

Each screensaver is one file in [`screensavers/hooks/savers`](screensavers/hooks/savers)
that draws on a shared canvas of braille dots, two wide and four tall to a
character.

```
claude --plugin-dir ./screensavers        # try your changes in a session
claude plugin validate ./screensavers     # check types and the manifest
claude plugin test ./screensavers         # run the tests
```

## License

[MIT with the Commons Clause](LICENSE). You may use, change and share it for
free, at work too, as long as the license stays with it. You may not sell it, or
a product or service whose value comes mostly from it.

This is an unofficial community project, not made or endorsed by Anthropic. The screensavers are original code, inspired by old favorites.
