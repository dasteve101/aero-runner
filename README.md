# Aero Runner

**[▶ Play it here: dasteve101.github.io/aero-runner](https://dasteve101.github.io/aero-runner/)**

Fly a jet through fantasy worlds, dodge everything, grab coins and reach the portal.
Made for phones, and works on computers too.

- **Phone:** swipe left, right, up or down. One swipe moves you one space. Double tap for a barrel roll.
- **Computer:** arrow keys or WASD. Space does a barrel roll and Esc pauses.

There are six worlds, each faster than the last. If you crash, you restart the level you are on.
Beat all six to unlock endless mode. Coins unlock new jets in the hangar. See [PLAN.md](PLAN.md) for the full plan.

## Working on it

There is nothing to install or build. Run `npm start` and open http://localhost:8000.
Run `npm test` to have a bot fly every level and check that they can be beaten.
Run `npm run stamp` before publishing, so phones pick up the new files.

| File | What it does |
|---|---|
| `js/sim.js` | Game rules, levels and obstacles |
| `js/worlds/` | Scenery, obstacles and colours for each world |
| `js/jet.js` | All the jets, their prices and powers |
| `js/shaders.js` | Painted look, water, sky and glow |
| `js/main.js` | Controls, camera, menus and saving |
| `js/audio.js` | Sounds and music |

Uses [three.js](https://threejs.org) (MIT licence) and the Titan One font (SIL Open Font Licence).
