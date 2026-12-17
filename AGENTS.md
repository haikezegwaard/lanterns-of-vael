# Handover for whoever works on this next

This file is for a developer or coding agent who picks the project up cold. `README.md` explains the game and its systems for a reader; this file explains how the work is done, what the owner wants, what is checked, and what is still open. Read both before changing anything.

## What this is and who it is for

**Lanterns of Vael** is a co-op 3D action RPG that runs in a browser (phone, tablet, laptop), built for the owner to play with his three sons (7, 11 and 14). Live at `https://haikezegwaard.github.io/lanterns-of-vael/` (GitHub Pages, served from `docs/`).

The owner's brief, in his words: "a great looking multiplayer rpg, think skyrim meets wow… all standard rpg aspects and coop missions as well as single player missions… run in browser (phone, tablet, macbook)… deploy it to a free hosting option… start out with a small map that we can extend later… easily accessible / low effort, but have a lot of game and story depth as well".

What he has said since, and expects to be respected:

- **Look**: atmospheric and realistic. Not cel-shaded, not low-poly, not blocky. Simple primitive shapes that read as "plastic" get rejected; use the world's textured materials, smooth or irregular forms, and real light.
- **Depth**: the game must not be "walking around, talking, and picking up the next mission". Choices, consequences, things to discover, reasons to play again.
- **Easy for a 7-year-old, deep for adults**: every system needs an automatic or recommended path (auto-spend, quick chat phrases, clear markers) next to the deep one.
- **Dutch and English**: every text exists in both (`src/i18n.js`).
- **When he gives examples, they are examples.** He wants a proposal that widens the idea, not a literal build of what he listed. For large or ambiguous work, state how you understood it and what you assume before building.
- **Report honestly**: say what was tested and what was not. Do not describe a plan as if it were done.
- **Sound**: he found the first synthesised version "too lovely, dull, plastic". He wants atmospheric RPG music and realistic battle sounds. See "Open points".

## Working agreements

- **Credentials**: never ask for or type passwords, tokens or keys. The owner signs in himself (GitHub CLI, Adobe/Mixamo).
- **Deploying**: the owner deploys. `./deploy.sh "message"` on his Mac commits everything and pushes to `haikezegwaard/lanterns-of-vael` (public). An agent without push access hands him a zip of the whole project, which he unzips over `~/lanterns-of-vael` and deploys. Unzipping does not delete: when a file is renamed or removed, give him the `rm` to run as well.
- **Money**: nothing is bought or subscribed to. Tripo's free plan cannot export models, so that route is closed unless he decides otherwise.
- **Licences**: Mixamo assets may be used in a game but not passed on as standalone assets; the owner chose to keep the converted models in this public repository. The raw FBX downloads are deliberately not in the repository. Anything new that is added needs a licence that allows it, and a credit in the game (the `credits` text in `src/i18n.js`, shown in the settings panel) and in `README.md`.
- **His computer**: if you get access to his files, touch only this project. His `Downloads` folder is full of personal files; earlier deliveries were written there as `lanterns-of-vael-roundN.zip` (round 4 to 12) and can be deleted.

## Build, run, test

```
npm install            # three, esbuild, peerjs, fonts
./build.sh             # bundles src/ into docs/game.js, copies static/, stamps a build number into docs/index.html
cd docs && python3 -m http.server 8765
```

Open `http://localhost:8765/`. Useful address parameters: `?net=bc` (co-op between two tabs of one browser, no network), `?net=relay` (force the relay path), `?season=spring|summer|autumn|winter`, `?festival=christmas|off`.

`docs/` is build output and is committed, because GitHub Pages serves it. Always run `./build.sh` before handing over.

### Tests (`tests/`)

They drive a headless Chromium with Playwright against `http://localhost:8765` (`pip install playwright && playwright install chromium`; software rendering via SwiftShader, so frame rates are very low and the scripts step the game themselves).

| Script | What it proves |
| --- | --- |
| `python3 tests/play.py tests/story.json` | One hero plays the whole main story (m1 to m5), the village defence, a boss, side content. Prints a list ending in `["final", …, ["m1","m2","m3","m4","m5"]]`. `play.py` runs any list of steps (`js`, `wait`, `shot`); env `TOUCH=1 W=844 H=390` for a phone. |
| `python3 tests/coop.py` | Two tabs: host and guest see each other, fight together, a co-op event started by the guest, host leaves and the guest takes over. |
| `python3 tests/company.py` | The shared chronicle: deeds made alone, joining, merging, a decision taken once, the verdict, effects visible on both sides. |
| `python3 tests/christmas.py` | Chat, the whole Christmas mission with two players, gift, screenshots in `/tmp/ws*.png`. |
| `python3 tests/act1.py` | Fenna's guide lines, the sparks job, a trust-gated thread and its trace in the world for both players, a flickering Lantern steadied by two players, the motive at the verdict. |
| `python3 tests/world2.py` | The bigger world: walking the causeway, quests m6/m7, the Star-post as travel point, swimming to the bell, a hamlet guard, mainland enemies. |
| `python3 tests/guards.py`, `swim.py`, `rogue.py` | Enemies around trees and guards at their post; swimming and ice; the rogue's creation screen, skills and a fight. |
| `python3 tests/shots.py '<query>' name:x,z,yaw,pitch,dist,hour … map` | Screenshots of any spot (`/tmp/sh_<name>.png`) and of the big map. |
| `python3 tests/helper.py`, `collide.py` | The spirit wolf in a fight, villagers being solid, swimming in the sea and ice on the lake at Christmas; how close you can walk to houses, posts, fences, trees and people. |
| `python3 tests/wardrobe.py` | Ilse's wardrobe with two players: trying on, too little gold, buying, what the other player sees, undo; screenshots `/tmp/wd_*.png`. |
| `python3 tests/calendar.py` | In-game days pass, the season changes for host and guest, layouts switch, the day is saved. |
| `python3 tests/season_shots.py christmas,autumn sq,n` | Screenshots of seasons (`/tmp/sn_<season>_<view>.png`); views are defined at the top of the file. |
| `python3 tests/audio_record.py '[["village",{"place":"village"},20,null]]'` | Records the sound engine to `/tmp/au_<name>.webm`; check loudness with `ffmpeg -i … -af volumedetect -f null -`. Nobody has listened to it this way; it only shows that it plays and how loud. |
| `python3 tests/join.py`, `trade.py`, `phone.py` | Joining from the title screen, trading between two players, phone layout. |
| `node tests/i18n-check.mjs` | Every text key exists in both languages and every key used in code exists. Must print three empty lists. |

Run `coop.py`, `play.py tests/story.json`, `company.py` and `i18n-check.mjs` after every change; the others when you touch their area. The local server sometimes dies between commands; restart it.

Test hooks: `window.VAEL` is the game state `G`; `VAEL.debug = { GM, R, UI, net, MD, CO, ST, AU, SE, SN, … }` are the modules (game, rpg, ui, net, models, company, story, audio, christmas, seasons). `VAEL.debug.skip = true` stops the render loop so a script can step with `GM.update(dt)`. `GM.teleport(x, z)`, `R.newChar(...)`, `G.startGame(c, code)`, `R.accept/credit/complete(quest)` are the usual shortcuts; the test files show them in use.

## Code map

Everything is plain ES modules bundled by esbuild; no framework. The style is dense (long lines, short names) with comments that say why. `G` (`src/state.js`) is the one shared state object.

| File | Holds |
| --- | --- |
| `src/main.js` | Boot, render loop, camera, input, what scene the audio hears |
| `src/data.js` | Content: places, paths, NPCs and their daily paths, enemies, spawns, classes, skills, talent trees, items, quests, choices |
| `src/i18n.js` | All text, `en` then `nl`; `t('key', …)` |
| `src/rpg.js` | Character, attributes, talents, stats, items, quests, saves (`localStorage`) |
| `src/game.js` | World objects, combat, enemy AI (host only), interactions, villagers' schedules, co-op protocol, chat |
| `src/ui.js`, `static/style.css` | HUD, panels (bag, hero, quests, party, dialog, shop, trade, chat), creation screen, touch controls |
| `src/net.js` | Peer-to-peer (PeerJS) with a relay fallback over public MQTT brokers; `net.diary` records what happened on a join |
| `src/company.js`, `src/story.js` | The family's shared chronicle (append-only deeds that merge between devices) and what the story does with it (virtues, trust, decisions, the culprit) |
| `src/world.js` | Terrain, sky, day and night, water, trees, grass, weather, the season look (`LOOK0`, `setLook`), colliders incl. switchable groups |
| `src/village.js`, `src/interiors.js` | The village and the rooms inside the houses |
| `src/act1.js` | Step 1 of `STORY.md`: flickering Lanterns, lost sparks, what the villagers' threads leave in the world |
| `src/towns.js` | Everything in the settlements besides houses: Brindel's windmill and yard, Harrowmere's Star-post and harbour, the hamlets, the drowned bell, the King's Gate |
| `src/seasons.js`, `src/christmas.js` | In-game calendar, season looks/layouts/folk, festivals; the Christmas co-op mission |
| `src/chars.js`, `src/models.js`, `src/portrait.js` | Rigged characters and animation retargeting; which look uses which model, hats and attachments, nameplates; face portraits |
| `src/audio.js` | Music, ambience, effects, footsteps, voices; all synthesised |
| `src/tex.js`, `src/fx.js`, `src/icons.js` | Procedural textures, particles, icons (generated by `tools/build-icons.mjs` from `tools/icons.txt`) |

`README.md` describes each system (co-op, the Company, seasons, interiors, characters, creatures, icons) and how to extend the map.

### Things that bite

- **Two languages**: a new text key in only one language shows the raw key. Run the i18n check.
- **Shaders**: several materials are patched with `onBeforeCompile` (terrain, foliage, grass, snow). Materials that share a patch function must set `customProgramCacheKey`, or three.js reuses the wrong program.
- **Host is the authority** for enemies, time and the calendar; guests send intentions. Anything that spawns or decides must run on the host (`net.isHost`) and be sent.
- **Co-op messages** are small objects with `t` as type, handled in one `switch` in `src/game.js`. Player info (`myInfo`) carries what others must see (gear, carried fir, hat).
- **Chronicle deeds** are permanent and merge by id; a decision is a deed with an exclusive key `x`, and the first one stands. Do not store anything there that should be undoable.
- **Saves** live in `localStorage` per browser. `R.migrate` fills in fields that older saves lack; extend it when the character shape changes.
- **Indoors** is a set of rooms far away at x > 300; anything that reads position must consider `me.inside`.
- **Browser cache**: `build.sh` stamps a version onto script, styles and models. Do not remove it; a stale cache was once mistaken for a failed deploy.
- **Performance** was only measured in headless software rendering. Phones are the real limit: avoid extra lights, keep seasonal props merged into the shared batches (see the kit in `src/seasons.js`).

## Assets and their pipeline

- **Characters** (`static/models/*.glb`, `anims.bin`): ten Mixamo characters (`akai, dreyar, erika, ganfaul, girl, guard, man, nightshade, paladin, pumpkin`) and thirteen clips (`idle, run, walk, slash, shoot, cast, cast2, death, roll, block, swipe, talk, sit`). Source FBX files were downloaded by the owner's account from mixamo.com (characters in T-pose with skin; clips "Without Skin") and are not in the repository. To add or redo one: download the FBX, convert with FBX2glTF (`tools/node_modules/fbx2gltf/bin/<OS>/FBX2glTF -b -i x.fbx -o x_raw.glb`), then `node tools/build-chars.mjs` or `node tools/build-anims.mjs <dir with a_<clip>_raw.glb> static/models/anims.bin` (clip list in `tools/anims.json`). `cd tools && npm install` gives the converters. `tools/inspect.mjs` and `tools/bones.mjs` look inside a GLB.
- **Wolf**: the Khronos sample Fox (credits in `README.md`), through `tools/build-creature.mjs`.
- **Icons**: game-icons.net, CC BY 3.0, via `tools/build-icons.mjs`.
- **Fonts**: Cinzel and Nunito from `@fontsource`, copied into `static/fonts`.
- **Everything else** (terrain, buildings, textures, sound) is generated in code.
- **Model viewer**: `dev/index.html` + `dev/view.js` show a model with its clips; its bundle and model copies are not committed.
- **Preview outside GitHub Pages**: `node tools/pack-preview.mjs <outdir>` makes a copy of `docs/` in which models are JSON files, for hosts that only serve web file types.

The story plan (three acts, more levels, a bigger world) is in `STORY.md`, with what the owner decided and what is built. He approved it and chose to start with step 1 (story on the existing island), which is built; step 2 (the causeway and Harrowmere) is next.

## The look of the world (round 18)

The owner found the world "blocky, not true to nature, clunky". What changed, and where it lives:

- **Photo surfaces instead of painted ones.** `static/tex/` (made by `tools/build-nature.py`, credits in `static/tex/NOTICE.txt`) is loaded by
  `src/nature.js` before the world is built. `NAT.mat.*` replaces `TEX.wood/plaster/rock/stone` and adds `cobble`; `NAT.ground.*` feeds the terrain
  shader (grass, moss, dirt, forest floor - the `wild` vertex attribute picks forest floor over trodden earth). Everything is optional: a missing
  file falls back to the painted texture from `src/tex.js`. The low setting skips the relief maps and shrinks pictures to 512.
- **Trees with a real branch structure.** `src/trees.js` grows them with ez-tree (`src/vendor/eztree`, MIT) from presets, then makes the game's own
  geometry: metres, a soft whole-crown normal, baked inner shadow, a per-leaf random `aR` (winter: `uBare` drops leaves one by one) and a far version.
  `world.buildTrees` draws the far version instanced per map cell and the full version only in a ring round the player (`treeNear`, refilled by
  `gatherTrees` every 6 m; the far shader hides what the ring shows). Variant = hash of the position, so trees keep their places.
- **Rocks** are three modelled boulders (`static/models/rocks.glb`, simplified to ~450 triangles), instanced per map cell.
- **Streets and the square** are paved ribbons / discs in the `cobble` material (`CB` batch) with loose edge stones (`src/towns.js`, `src/village.js`).
- **Mountains** are three ridgelines drawn in a shader on one ring (`buildSky`).
- **Light**: half-size ambient occlusion on the high setting (`SoftAO` in `src/main.js`; it skips foliage, glows, water, sky and anything with
  `userData.noAO`). When frames run slow the game first lowers sharpness once, then drops the AO, then pulls the detailed-tree ring in.
- **Creatures**: the boar has a lathe-turned body and head; capsules and the shared primitives have more segments.
- `?q=low|high` forces a quality setting. `tests/stills.py` draws single frames with the loop stopped (fast under software rendering) and prints
  draw calls / triangles per frame. Last measured: high about 4-6 million triangles a frame in forest and village, low about 1 million.

- **Atmosphere (round 19)**: `fog_fragment` is patched in `src/main.js` so lit things in the distance glow towards the sun; a light-shaft pass
  (`rays`, aimed by `aimRays`) smears the sun's hot core outward; the grade is a little more saturated. Winter and Christmas have a low warm sun
  (`low` in the look), blue sky light over snow, drifts and glints on the snow, snow on boughs (`snowy` on bark), frosted grass, and northern
  lights at night (`aurora` in the sky shader). Water reads its depth from a small sea-bed picture (`tH`): clear shallows and surf. Grass has gusts.
  When frames run slow the extras now go before sharpness: ambient occlusion, then the detailed-tree ring, then resolution.
- **Round 20** (owner: water, horizon, identical houses, village without structure). Water (`buildWater`): noise-built surface instead of
  crossed sines, mirrors the sky with its clouds, depth colour and see-through shallows from the sea-bed picture, narrow surf. Horizon: a real
  ring of mountain land 640-1300 m out (`buildSky`), lit by the sun, hazed towards the fog colour, snowed over in winter. Houses: `HOUSES` entries
  take `up` (two storeys), `base` (stone ground floor), `rf` (tile / slate / wood roof in the `SH` batch with `TEX.shingle`), `steep`, and varied
  wall colours. Brindel is now a crossroads village: the nine newer houses stand in rows along the four streets (their `c` is the road point their
  door faces), each with a fenced back garden; the ring street is gone. The eight old houses round the square did not move (story, interiors and
  NPC spots hang on them). Villagers whose walks were laid along the old ring street were not re-routed.
- **Round 21**: Brindel's market place. The seven old houses now stand in four straight rows facing a paved market place (radius 15.7) instead
  of in a ring looking at its middle; each has `c`, and `facing(H)` in `data.js` is the one place that says which way a house looks (interiors,
  Christmas wreaths and stepping stones use it). Three filler houses close the rows; they sit at the END of `HOUSES` so no older house changed
  its number. The inn (house 4) is the largest building. The NPC spots did not move.
- **Round 22**: characters. `polish()` in `src/chars.js` runs once per model material: lifts the dark Mixamo textures, strengthens their colour,
  and gives grey and black cloth and metal the model's own hue (`grade` in `CFG`: gamma, vibrance, hue, saturation, strength; warm pixels such as
  skin, leather and gold keep their colour; near-black counts as colourless). Also a faint self-glow, a rim light, and no see-through materials.
  Heroes: warrior blue and gold, ranger green, mage violet, druid teal, rogue crimson. `tests/heroes.py` renders the five side by side.
- **Round 23**: the owner pointed at github.com/witnesstodark/broken-sky (an Unreal game whose models were generated in Tripo and assembled in
  Blender) and asked for that look with free tools only, for heroes, villagers and creatures. Pipeline, proven on the warrior:
  1. Tripo Studio in the owner's browser, **model version H2.5** (the only one the free plan may export: 15 exports and 200 credits a month,
     public models, non-commercial use), text prompt, T-pose on, 2K texture, 80k triangles: 30 credits. Export as GLB; the owner has to confirm
     the save dialog on his Mac. Never buy anything.
  2. `python3 -I tools/rig/rig.py src.glb <donor>_raw.glb out.glb 16000` (needs `pip install bpy`): reads the body's landmarks off the mesh, fits
     the donor's Mixamo skeleton, skins by nearest bone with rules for arms, legs and shoulder plates, trims triangles. The raw Mixamo donors are
     not in the repo (licence); any Mixamo character exported as GLB works.
  3. `tools/rig/pack.sh out.glb static/models/<name>.glb` (1024 px webp, meshopt), then an entry in `CFG` in `src/chars.js` (`raw: 1` keeps the
     texture as generated) and in `RIG` in `src/models.js`. Because the bones carry Mixamo names, every existing animation works.
  Done (round 24): all five heroes - `knight` (warrior, `blade`), `archer` (ranger, `bow` in the left fist via `gripL`), `wizard` (mage, `staff`),
  `shaman` (druid), `thief` (rogue, `daggers`). The prompts used are in `tools/rig/PROMPTS.md`. rig.py lifts A-pose arms to a T-pose rest and
  keeps shoulder plates with the chest. Tripo credits left this month after these: 25 of 200; exports left: 10 of 15. To do: villagers, creatures.
  The owner asked whether a second Tripo account under an alias address could be made for more credits: declined (the limit is Tripo's, per person).
- **Gaits (round 24)**: stroll / run / sprint in `game.js` (`me.gait`): Shift sprints (x1.38), X toggles strolling, on touch a light push strolls
  and the stick held right out for a second sprints. `tests/gaits.py` measures them. Other players are still drawn running at any speed.
- **Fighting moves (round 25)**: 26 clips in `anims.bin` (13 new: `backhand, chop, round, kick, stab, leap, dual, dual2, bolt, area, summon, heal, hit, cry`,
  all exported on the Mixamo character Nightshade "Without Skin"; names and cut points in `tools/anims.json`, a sixth value there scales the hips' rise,
  used to tame the leap). `tools/build-anims.mjs` needs the converters in a folder with `node_modules` (see `tools/package.json`).
  In `chars.js`: `u.attack(kind, dur)` plays the clip named by `kind` (`melee` = the model's own blow, `spin` = the whirl) and **returns the seconds
  until the blow lands**; `MIN`, `HIT` (time warp to the hit point) and `FULL` (clips that need the legs even on the run) hold the timing;
  `u.flinch()` jerks the upper body (the `hit` clip) when a blow lands. In `game.js`: `anim(kind, dur, colour)` -> `swing(model, spec, cls)`; the
  spec `clip[#hexcolour][@seconds]` is what `me.kind` carries to the other players, so everybody draws the same move, blade wake and hand glow.
  `CHAIN` is the basic attack per class (three moves, the third hits x1.35; the rogue's third cuts all around); an archer with an enemy on top of
  her kicks it 3.4 m away (`eff.k` in `applyDamage`). Skills wait for the hit moment with `wind(d, fn)` before their effect and damage.
- **Spell and weapon effects (round 25)**: `src/spellfx.js` - blade wakes (`swoosh`), light gathering in a hand (`charge`), rune circles (`rune`),
  fire / frost blasts (`blast`, `scorch`), ice spikes (`frost`), roots (`roots`), healing light (`pillar`), shield dome (`dome`), battle cry
  (`shout`), smoke (`smoke`), falling arrows (`rain`) and the meteor rock (`meteor`). It only draws; `playFx` in `game.js` decides when
  (new kinds: `fire, nova, slam, fan, smoke, roots, dome, aura`; `zone` is now a rune circle). Every shader `pow()` there is clamped: a negative
  base gave a black frame through the bloom pass. `tests/moves.py` renders moves and spells to a sheet, `tests/fight.py` checks chain, kick,
  flinch and every skill without pictures.
- **Legs under the hips (round 26)**: generated bodies stand with their feet far apart, and a skeleton fitted straight onto that walks bow-legged.
  `tools/rig/rig.py` now puts the hip joints at the donor's width, slants each leg bone out to the shin, then swings the legs in under the hips
  (feet turned back level) and makes that the rest pose - the same trick as the A-pose to T-pose step for the arms. All five heroes were
  re-rigged from the Tripo originals. `tests/gaitlook.py` shows the stroll and the run of a hero from the front.
- **Enemies (round 27)**: the gloomling is a generated imp (`static/models/gloomling.glb`, Tripo, rigged with the Mixamo skeleton through
  hand-given landmarks - `rig.py` takes them as a sixth argument for bodies that are not built like a person; prompt and values in
  `tools/rig/PROMPTS.md`). Mireling, tidecrawler, ashling and the Marshmother are the same body with skin and eyes turned to another colour
  (`skin` in `ENEMIES`, `GL` / `GE` recolours in `RIG`, `src/models.js`); the Marshmother also wears a crown of thorns. The golem is stacked
  from the landscape's photo-surfaced boulders with joints at shoulders, elbows, hips and knees (`makeGolem`; the low tier loads only one
  boulder shape, so every index into `golemGeos` must wrap). Still hand-built from simple shapes: boar, bat, wisp. Mixamo characters: hollow,
  warden, thornling. Wolf: the fox model. `tests/foes.py` lines enemy models up standing, running and striking.
- **The dragon (round 28)**: G or the dragon button calls a dragon to ride (`toggleDragon`, `flyStep`, `breath`, `ride` in `game.js`). `me.mount` =
  riding, `me.alt` = metres above the ground under it (eased to `CRUISE` 17 and back to 0); no collisions in the air, only the map's edge.
  In the air: nothing can hurt or target you (`hurtMe`, the enemy scan and the target check skip `alt > 2.5`), no skills, roll or using
  things, and the attack button breathes fire (12 energy, 1.1 s, x1.5 in a 4.2 m circle, bosses take 30%). Landing is refused on water,
  inside a building's box and off the map. The eleventh value of a player's state is their height while flying (0 on foot), so everybody
  draws everybody's dragon. The model is hand-built (`makeDragon` in `models.js`: lathe body, swaying neck and tail, wings that beat in two
  parts, legs that tuck in). It is blue until the rider picks another colour in the hero panel (`c.dragon`, sent to the others as `dc`);
  a generated model can replace it when there are Tripo credits again.
  `tests/fly.py` (rules and pictures), `tests/coopfly.py` (two players), `tests/dragon.py` (the model from all sides).
- **Weapons for enemies (round 28)**: `ARMS` in `models.js` builds what goes in an enemy's right fist (`arm` in `RIG`): club (gloomling),
  cleaver (mireling), trident (tidecrawler), ember mace (ashling), root staff (Marshmother), scythe (hollow), thorn club (thornling and
  thornguard); `POLES` are carried upright like a staff. Armed enemies strike with one of three swings (`melee(m, dur, armed)` in
  `makeEnemyModel`). The warden already had a sword; golem, boar, wolf, bat and wisp have no hands.
- Not built: generated models for boar and bat (no Tripo credits left this month), enemies with new moves of their own, other players' stroll / sprint animation, a swim stroke.
- Never put a `//` comment inside a one-line shader string or a one-line arrow function: it silently comments out the rest of the line.

Not checked on any real device: frame rate, loading time of the extra 4 MB, memory on phones.

## State on 10 December 2026

Shipped (the repository matches hand-over "round 15"; "round 16" adds swimming, guards, enemy collisions, the rogue, the bigger Brindel, the hamlets and Harrowmere): four classes with attributes, origins and talent trees; class auras and combos; main story m1 to m5 with a decision each, side quests, bounties, a village defence; the Company chronicle with virtues, trust, rumours, clues and a verdict; walk-in houses and villagers with daily schedules; co-op with relay fallback, trading and chat; the seasons system with four seasons and the Christmas festival; the rebuilt sound engine.

### Checked only by scripts and screenshots, never on a real device by the developer

- Phone and tablet performance and touch feel, especially with snow, the Christmas market and the weather particles.
- The relay path between two real networks (the owner reported that joining works; whether directly or by relay is unknown).
- Two players inside the same house.
- The summer layout (never looked at in a screenshot).
- All sound: it plays without errors at a sane level, but nobody on the development side has heard it.

- Step 1 of the story (guide, flickering Lanterns, sparks, villager threads): logic tested by `tests/act1.py`; the new texts were not proofread by a native Dutch reader, and the pacing (how often a Lantern flickers, how long it takes to steady, how fast trust opens the threads) is untuned.

- Round 16 (the bigger world): tested by scripts and a handful of screenshots only. Not looked at: Woodend and most of the mainland on screen, the new lanes at night and in each season, how the bigger terrain (two thirds more ground) runs on phones, the rogue's balance against the other classes, guards in co-op on a guest's screen. Harrowmere's houses cannot be entered yet, its story stops after `m7`, and the new houses in Brindel have no cobbled lanes to their doors.

### Open points

1. **Sound quality.** The owner asked for atmospheric, realistic sound. The engine was rebuilt with reverb, strings, plucked strings, flute, horn, choir and drums, and layered battle sounds, but it is still synthesis and his verdict on this version is not in yet. If it still sounds fake, the fix is recorded audio: for example Kenney's "RPG Audio" and "Impact Sounds" packs (CC0) for effects and CC-BY music, converted to MP3 (older iPhones do not play OGG), credited, and loaded by `src/audio.js` in place of the synthesised versions. Downloading them needs the owner's OK and a route to the files; the development sandbox could not reach them.
2. **Wolf ambush tuning** in the Christmas mission (2 wolves plus one per extra player) is a guess for the youngest player.
3. **Beasts** still use one wolf model and hand-built creatures; the owner chose to leave them for now.

### Ideas the owner has seen and liked the direction of, not started

Law and mischief (witnesses, a bounty, jail); the Gloom pushing back so lit lanterns can dim; generated rumours and small situations; starting a new chronicle after finishing; a vote when the party decides together; the pet visible to other players; village projects the family builds up; an own house; professions; walking and skating on the frozen lake; a seasonal quest for each in-game season; more festivals (the system takes any real-date range).

## Handing work over

1. Run the tests listed above and look at screenshots of anything visual; say plainly what you did not check.
2. `./build.sh`, commit with a message that says what changed.
3. If you cannot push: zip the project without `node_modules`, `.git`, `dev/view.bundle.js` and `dev/models`, give it to the owner with the unzip and `./deploy.sh` command, plus an `rm` for anything renamed or deleted.
4. Update this file's "State", "Open points" and ideas list, and `README.md` when a system changes.
