# Aero Runner

Fly a jet through fantasy worlds, dodge everything, grab coins and reach the portal.
Made for phones, and works on computers too.

- **Phone:** swipe left, right, up or down. You can keep swiping without lifting your thumb.
- **Computer:** arrow keys or WASD. Esc pauses.

Level 1, the Enchanted Forest, is ready to play. See [PLAN.md](PLAN.md) for what comes next.

## Working on it

There is nothing to install or build. Run `npm start` and open http://localhost:8000.
Run `npm test` to have a bot fly the level and check that it can always be beaten.

| File | What it does |
|---|---|
| `js/sim.js` | Game rules, levels and obstacles |
| `js/forest.js` | Scenery and obstacle shapes for level 1 |
| `js/jet.js` | The jet |
| `js/shaders.js` | Painted look, water, sky and glow |
| `js/main.js` | Controls, camera, menus and saving |
| `js/audio.js` | Sounds and music |

Uses [three.js](https://threejs.org) (MIT licence) and the Titan One font (SIL Open Font Licence).
