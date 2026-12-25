# Riptide · Palm Bay

A third-person surfing and jet ski game with chase, rider and front cameras. It runs in a WebGL 2 browser using plain JavaScript, GLSL, HTML, CSS and Web Audio. All graphics, fonts and sounds are local. When browser storage is available, the game saves your selected rider, free ride high score and best distance for each race length.

## Play

Open `index.html` in a current browser with hardware acceleration enabled. Pick a tide using the arrows next to Conditions, then choose Surf, Jet Ski or Race. In Surf, the run and board launch happen automatically. Five computer-controlled riders join you in both free ride modes and compete in races.

Click the **Rider** portrait at the top right of either menu or press **R**. Choose Luca, Mika, Rio, Zane, Nia or Kaia. You can use arrow keys and Enter or tap a portrait. Your choice sets your appearance and vehicle color. The other five athletes ride alongside you. Every rider has the same speed and handling.

- Collect gold rings for 250 points and a short boost.
- Once offshore, hold a turn as a crest approaches. When the wave catches you, ride along its face. At High or King tide the incoming crests pitch into overhead barrels. Hold a turn on the moving face to tuck under the curl, then release to exit and bank a barrel bonus.
- Jump near the top for more air. Hold left or right at takeoff on the surfboard for a spin. The score is awarded on landing.
- Dive in deeper water on the board. Release the dive control to resurface.
- On the jet ski, hold the accelerator to cruise at about 113 km/h. Tap Dive once on the surface to submerge for three seconds. You can steer underwater. The ski launches automatically with a short boost when it resurfaces. A gauge shows when the dive is available again.
- Switch rides during a free ride without giving up your score. You can also start a new ride from the pause menu.

## Jet ski racing

Choose **Race** for a **3-minute Sprint** or **5-minute Endurance** race. Hold the accelerator during the countdown. The rider who travels farthest down the course before time runs out wins. Pausing stops the event clock.

Follow the flags, line up behind a rival to draft and ride through gold rings to boost. Going wide costs speed. Time your dives between rings because you cannot collect rings while submerged. The results show all six distances, your peak speed, dives and rings. These are single-player events with local AI opponents.

## Controls

| Action | Keyboard |
| --- | --- |
| Choose a rider in the menu | R |
| Steer or spin | A / D or left / right arrows |
| Accelerate | W or up arrow |
| Slow down | S or down arrow |
| Jump | Space |
| Dive on the board | Hold C |
| Three-second jet ski dive | Tap C |
| Switch vehicles in free ride | J |
| Cycle chase, rider and front views | V |
| Pause and resume | Esc or P |
| Toggle sound | M |
| Fullscreen where supported | F |

You can also click the on-screen keys. On phones and tablets, play in either portrait or landscape. Steer with the left arrows, hold GO to accelerate, and use JUMP to launch. Hold DIVE on the surfboard or tap it once on the jet ski. You can steer and accelerate at the same time with two thumbs. The pause menu includes free-ride vehicle switching. Phone menus scroll when needed, and the game pauses if it goes into the background. Mobile rendering uses a lower pixel budget, with frame-rate adaptation.

## Build

From the repository root, run `python3 game/build.py`. The script writes `index.html`. No dependency installation is needed. Rebuild after editing the source. A local web server is optional. For example, run `python3 -m http.server 3000` and open `http://localhost:3000`.

Run `node game/test.mjs` with a current Node.js installation to test movement, scoring, jumps, wave capture, diving and jet ski handling across all three conditions. The test runs both race lengths to the final simulation step and checks the finishing order. It also exercises each of the six skeletons on both craft, including wrist and ankle contact during turns and dives.

## Implementation

- `physics.js` advances the simulation at 120 Hz. A shoaling swell with harmonics, wave groups and crossing waves determines the surface at the board's nose, tail and rails. The board tracks the surface until launch, then follows gravity until contact. An assisted turn uses the rate of change of the wave phase to follow a moving face.
- `racing.js` handles both clocks, course geometry, rival movement, drafting, standings and jet ski dives. The dive is a fictional arcade maneuver. Its depth depends on speed and seabed clearance. A cubic ascent blends into an impulse based on depth, thrust and the oncoming slope. Gravity takes over in the air, with hull contact and drag on reentry.
- `gl.js` renders the sea surface with the corresponding GLSL displacement function, analytic slopes, ripples, reflections, foam and underwater lighting. A nonuniform grid concentrates detail near the player. Resolution adapts to rendering speed.
- `motion.js` uses damped springs to drive weight transfer and head stabilization from angular velocity, acceleration, heave and impacts. AI riders sample each end of their hull and each rail to calculate bank, pitch and launch velocity. Once airborne they coast under gravity until the hull meets the moving surface.
- `surfer.js` poses both weighted meshes with 16 bone transforms including wrist pivots, inverse kinematics, and separate hair motion. The shader applies individual builds, face details, clothing and team colors. `scenery.js` builds the beach, skyline, birds, fish and effects. `fleet.js` supplies the rivals, buoys and wakes.
- `math.js` supplies vector and matrix operations. `audio.js` manages sound. `main.js` and `hud.js` handle input, menus, results and the animation loop. `logo.js` draws the title. The template and CSS define the interface; `mobile.css` contains the touch layout, safe-area spacing and compact menu/HUD rules.

The game uses assisted forward motion and an endless course. Low, high and king tide are stylized combinations of sea level, swell size and speed. It models wave height and slope, with spray and foam representing breaking water. High and King tide add a procedural pitching lip above the rideable water surface, including a crouched barrel ride and lower tracking camera. It is a real-time geometric approximation, not a fluid-volume simulation or real-world tidal prediction.

## Credits

The two adult rider meshes in `assets/athlete.bin` and `assets/sprinter.bin` use the MakeHuman base topology, shape targets and rig weights released under CC0. The source data is available in the [MakeHuman repository](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data). Credits include Manuel Bastioni, Data Collection AB, Joel Palmius and Jonas Hauquier.

Barlow and Barlow Condensed are by the Barlow Project Authors. SIL Open Font License text is included in the assets folder and the built HTML. The original rider portraits, menu illustrations, sky texture and jet ski dive sound effect were generated for this game. The game scene is rendered in real time.
