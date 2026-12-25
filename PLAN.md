# Aero Runner: game plan

Status: everything below is built. Next: playtesting and fixing what is too hard, too easy or boring.

## Decided
- **Title:** Aero Runner
- **Type:** a flying game that plays like Subway Surfers, in a web browser, hosted on GitHub Pages
- **Played on:** mostly a phone
- **Player:** a modern black jet in the style of the SR-71 Blackbird
- **Look:** fantasy, in the style of Dota, with all our own original art (see concept-art/). No mushrooms.
- **Levels:** every time you finish a level, you go to a different place
- **Crashing:** you go back to the start of the level you are on, and the game remembers your level
- **Shield rune:** saves you from one crash
- **Chaser:** nothing chases you
- **Coins:** used to unlock new jets, which should take a long time to earn
- **Jet prices:** wooden 1,000, air 2,000, water 5,000, ice 10,000, fire 20,000, lightning 40,000, dragon 100,000
- **Controls:** one swipe moves one space; double tap does a barrel roll
- **Jets to unlock:** wooden, fire, ice, water, lightning, air, dragon
- **Level length:** a little longer than a minute
- **Endless mode:** even harder than level 6
- **Credit:** "Made by VD" at the bottom of the screen in endless mode

## Places (fantasy look)
1. **Enchanted forest:** giant trees, a glowing river, stone towers
2. **Ancient ruined city:** broken arches, statues, magic crystals
3. **Desert canyon:** rock arches, giant bones, sandstorms
4. **Frozen mountains:** ice spikes, frost magic, snowstorms
5. **Volcano:** lava rivers, flying fire rocks, dark castles
6. **Star realm:** floating islands, asteroids, portals

## Filled in by Claude (part of what is being approved)
- Phone held upright, one thumb: swipe left, right, up and down. Arrow keys on a computer.
- Three lanes and three heights to fly in
- Levels last about 1 minute 15 seconds, and each one is a bit faster
- A magic portal at the end of each level takes you to the next place
- You keep your coins and jets when you crash
- Other runes: magnet, turbo, double score
- Endless mode unlocks after level 6, starts faster than level 6 and keeps speeding up
- Coins, jets and best score are saved on the phone, with no accounts

## Jet powers (suggested by Claude, cheapest first)
| Jet | Look | Power |
|---|---|---|
| Blackbird | black and gold, blue engines | none, the starting jet |
| Wooden | planks and brass bands | does double barrel rolls |
| Air | white and silver, swirling wind trails | changes lanes faster |
| Water | deep blue, splashing trails | magnet rune lasts longer |
| Ice | frosty crystal wings, snow trail | turbo rune lasts longer |
| Fire | red and orange, flame trail | double score rune lasts longer |
| Lightning | purple and yellow, crackling sparks | coins are worth double |
| Dragon | scales, dragon wings, fire breath | starts every run with a shield |

## Build order
1. Level 1 playable: flying, obstacles, coins, crashing, shield rune, portal
2. Playtest on a phone and fix what is too hard, too easy or boring
3. Levels 2 to 6
4. Jet hangar, other runes, sounds, endless mode
5. Put it on GitHub Pages
