# Lanterns of Vael / De Lantaarns van Vael

A co-op browser RPG for families. Runs on phones, tablets and laptops; no install, no server.

**Play:** open the GitHub Pages URL of this repo. Add it to your home screen on a phone/tablet for fullscreen.

## Playing together
Every player hosts their own world under a 4-letter code (👥 menu). To play together, the others type that code
on the start screen or in the 👥 menu. Browsers connect directly to each other (WebRTC via the free PeerJS broker),
so it works best on the same Wi-Fi; the host should keep the game tab open and in front.

## Project layout
| Path | What |
| --- | --- |
| `src/data.js` | **The game's content**: map places, paths, NPCs, enemies, spawns, items, quests |
| `src/i18n.js` | All text, English + Dutch |
| `src/tex.js` | Procedural textures (ground, rock, stone, wood, thatch, bark, cloth, metal, foliage) — no image files |
| `src/world.js` | Terrain, sky, day/night, trees, grass, village, lanterns |
| `src/chars.js` | Rigged characters: loads `static/models/*.glb`, retargets the shared animation pack, blends upper/lower body |
| `src/models.js` | Which model each hero / villager / enemy uses, plus the hand-built creatures and props |
| `static/models/` | Character models (meshopt GLB, WebP textures) and `anims.bin` (motion clips) |
| `tools/`, `dev/` | Asset pipeline scripts and a small model/animation viewer (not part of the site) |
| `src/game.js` | Combat, enemy AI, interactions, multiplayer protocol |
| `src/rpg.js` | Stats, items, loot, quests, saves |
| `src/ui.js`, `static/style.css` | HUD, menus, touch controls |
| `docs/` | The built site that GitHub Pages serves |

## Extending the map
1. Add a place to `PLACES`/`REGIONS` and a road to `PATHS` in `src/data.js`; shape its terrain in `height()` in `src/world.js`.
2. Add enemies to `ENEMIES` + `SPAWNS`, NPCs to `NPCS`, quests to `QUESTS`.
3. Add the names and dialogue for the new keys in both languages in `src/i18n.js`.
4. `npm install && ./build.sh`, then commit `docs/`.

Publish: `./deploy.sh` (needs the GitHub CLI, signed in with `gh auth login`).

Local test: `./build.sh && npx http-server docs` (add `?net=bc` to test multiplayer between two tabs of one browser).

## Character models
The people and humanoid enemies are [Mixamo](https://www.mixamo.com) characters and motion clips (Adobe). They were
downloaded as FBX, converted with FBX2glTF, then shrunk by `tools/build-chars.mjs` (textures to WebP, meshes simplified
and meshopt-compressed) and `tools/build-anims.mjs` (clips trimmed and packed into `anims.bin`). At load time
`src/chars.js` retargets the clips onto every skeleton, so one set of animations drives all ten models.
To add a character: export it from Mixamo in T-pose, run the two steps above, add it to `CFG` in `src/chars.js` and
point a look at it in `RIG` in `src/models.js`.

Mixamo's terms allow using these assets inside a game, but not passing the model files on as standalone assets -
keep that in mind before making this repository public.

## Creatures
Animals and monsters that are not human-shaped use their own skeleton and clips: any GLB with an idle clip and a
walk/run clip works. Run it through `tools/build-creature.mjs`, add it to `CREATURES` in `src/chars.js` (size, clip
names) and return it from `makeEnemyModel` in `src/models.js`. Attack lunges and falling over are done in code, so
the file does not need those clips.

The wolf is the Khronos glTF sample **Fox** - model by PixelMannen (CC0), rigging and animation by @tomkranis
(CC-BY 4.0), glTF conversion by @AsoboStudio and @scurest - recoloured grey.

