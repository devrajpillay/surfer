# Riptide · Palm Bay

A third-person surfing and jet ski game with an optional rider camera. It runs in a WebGL 2 browser using plain JavaScript, GLSL, HTML, CSS and Web Audio. All graphics, fonts and sound synthesis are local. The only stored game data is a personal best score in the browser, when storage is available.

## Play

Open `index.html` in a current browser with hardware acceleration enabled. Pick a tide using the arrows next to Conditions, then choose Surf or Jet Ski. The run and board launch happen automatically.

- Collect gold rings for 250 points and a short boost.
- Once offshore, hold a turn as a crest approaches. When the wave catches you, ride along its face. Release to head out again.
- Jump near the top for more air. Hold left or right at takeoff on the surfboard for a spin. The score is awarded on landing.
- Dive in deeper water on the board. Release the dive control to resurface.
- Switch rides on the water without giving up your score. You can also start a new ride from the pause menu.

| Action | Keyboard |
| --- | --- |
| Steer or spin | A / D or left / right arrows |
| Accelerate | W or up arrow |
| Slow down | S or down arrow |
| Jump | Space |
| Dive on the board | Hold C |
| Switch vehicles | J |
| Toggle rider view | V |
| Pause and resume | Esc or P |
| Toggle sound | M |
| Fullscreen where supported | F |

Touch controls appear on phones and tablets. Steer with the left pair of arrows. Use the up arrow to jump and hold GO to accelerate. The down arrow dives on the board or brakes on the jet ski. The pause menu includes ride switching.

## Build

From the repository root, run `python3 game/build.py`. The script writes `index.html`. No dependency installation is needed. Rebuild after editing the source. A local web server is optional. For example, run `python3 -m http.server 3000` and open `http://localhost:3000`.

Run `node game/test.mjs` with a current Node.js installation to test movement, scoring, jumps, wave capture, diving and jet ski handling across all three conditions.

## Implementation

- `physics.js` advances the simulation at 120 Hz. A shoaling swell with harmonics, wave groups and crossing waves determines the surface at the board's nose, tail and rails. The board tracks the surface until launch, then follows gravity until contact. An assisted turn uses the rate of change of the wave phase to follow a moving face.
- `gl.js` renders the sea surface with the corresponding GLSL displacement function, analytic slopes, ripples, reflections, foam and underwater lighting. A nonuniform grid concentrates detail near the player. Resolution adapts to rendering speed.
- `surfer.js` uses a weighted human mesh, inverse kinematics and procedural geometry for the rider, board and jet ski. `scenery.js` builds the beach, skyline, birds, fish and effects.
- `math.js` supplies vector and matrix operations. `audio.js` synthesizes sounds. `main.js` handles input, menus, scores and the animation loop. `logo.js` draws the title. The template and CSS define the interface.

The game uses assisted forward motion and an endless course. Low, high and king tide are stylized combinations of sea level, swell size and speed. It models wave height and slope, with spray and foam representing breaking water. It does not simulate overturning fluid volumes or real-world tidal predictions.

## Credits

The rider's custom mesh in `assets/athlete.bin` uses the MakeHuman base topology, shape targets and rig weights released under CC0. The source data is available in the [MakeHuman repository](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data). Credits include Manuel Bastioni, Data Collection AB, Joel Palmius and Jonas Hauquier.

Barlow and Barlow Condensed are by the Barlow Project Authors. SIL Open Font License text is included in the assets folder and the built HTML. The original menu artwork and sky texture were generated for this game. The game scene is rendered in real time.
