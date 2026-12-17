# Lanterns of Vael / De Lantaarns van Vael

A co-op browser RPG for families. Runs on phones, tablets and laptops; no install, no server.

**Play:** open the GitHub Pages URL of this repo. Add it to your home screen on a phone/tablet for fullscreen.

## Playing together
Every player hosts their own world under a 4-letter code (👥 menu). To play together, the others type that code
on the start screen or in the 👥 menu. Browsers connect directly to each other (WebRTC via the free PeerJS broker),
so it works best on the same Wi-Fi; the host should keep the game tab open and in front.

### Chat and sound

- **Chat** (button with the speech balloons, or `T`; only shown when someone else is in your world): twelve quick phrases that every player reads in their own language, plus a free text line. The line appears at the left and as a balloon over the speaker.
- **Sound** (`src/audio.js`) is made in the browser, without audio files: a hall reverb, a string ensemble, plucked strings (harp, lute), flute, horn, choir and deep drums. The music follows where you are (title, village, indoors, wild, night, Gloom, Christmas) and a battle layer of drums and low strings comes in when you fight. Weapon, world and footstep sounds are layered from noise, a body thud and metal partials. Sound and music can be switched off separately in the settings. On an iPhone the silent switch mutes it.

## Seasons and festivals

Brindel has its own calendar (`src/seasons.js`). Every in-game day counts (a day lasts 14 minutes); after `DAYS` (3) days the next season comes: spring, summer, autumn, winter. The host's calendar counts for everyone in the world and is saved with the hero.

A season is described in one place:

- **`SEASONS.<name>.look`**: numbers that the whole world hangs on (`LOOK0` in `src/world.js`): snow cover, colour of grass and leaves, how bare the trees are, ice on the lake, colour of light, fog and sky, and what falls from the sky (petals, leaves, snow). A new look fades in while you play.
- **`LAYOUT.<name>(K)`**: what stands in the world only in that season, built with the same batches and materials as the village, including its own colliders. Spring: flower beds, a maypole, beehives. Summer: sunflowers, a washing line, a hay cart, fruit crates. Autumn: pumpkins, hay bales, leaf heaps, a scarecrow. Winter: snow heaps, firewood, a snowman.
- **`FOLK`** entries with `when: '<name>'`: villagers who are only around then.
- Quests with `season: '...'` in `src/data.js` only exist then.

A **festival** is the exception to the calendar: it follows the real date, lays itself over the in-game season and brings its own look, layout, folk and quests. **Christmas** (1 December to 6 January) turns the world to deep snow with a Christmas market on the square, fire baskets, garlands on the lamp posts, snowmen and red hats on the villagers. Its co-op story (`src/christmas.js`): Fenna asks the Company to fetch a fir from the Whisperwood (whoever carries it is slow, and the wolves come), set it up in the square and collect twelve decorations: one from each of seven villagers and five frost stars, two of them inside houses. Every decoration is a deed in the chronicle, so the tree grows for the whole family: wreaths on the doors at 3, strings of lights at 6, and at 12 the tree can be lit, with a gift and a red hat for every hero.

To add a season or festival: add an entry to `SEASONS` or `FESTIVALS`, a function to `LAYOUT`, and the texts `sn.<name>` and `sn.<name>.sub` in `src/i18n.js`. To look at one: `?season=autumn` (any of the four, without festival), `?festival=christmas`, `?festival=off`.

## The world

The island of Brindel is joined by a causeway (east of the Mistmoor) to the mainland, where the fishing town of **Harrowmere** stands, with the Saltmarch to its north, the Ashen Downs to its south and the shut King's Gate in the east. On the island there are two hamlets, **Mirrormere** by the lake and **Woodend** at the edge of the Whisperwood, and Brindel itself has outer lanes, a windmill and a training yard.

- The ground covers x -192..448 and z -192..192 (`heightRaw` in `src/world.js`; `TOWNS`, `CAUSEWAY`, `PATHS`, `REGIONS` in `src/data.js`). Rooms inside houses lie far away at z = 400.
- Houses are `HOUSES` in `src/data.js` (`c`: the square a door faces, `st`: the style); everything else that stands in a settlement is built in `src/towns.js`. Named people are `NPCS`, passers-by `FOLK`.
- Island trees and rocks keep their old places because they roll their dice against the old roads only; the mainland has its own dice. Keep that when you add roads or towns.
- **Swimming**: deeper than about a metre a hero swims (slower, no fighting); enemies stay ashore. When the water is frozen you walk on the ice.
- **The watch**: anyone with a guard look (`guard`, `guard2`) attacks enemies that come near their post (`gr`: how far, default 34 m). Every device moves the guards; only the host's blows count.
- **Streets**: cobbles are laid by `street`, `plaza` and `doorLane` in `src/towns.js`.
- **People are solid**: villagers, passers-by and other heroes push you aside softly (`bump` in `src/game.js`); fences have colliders.
- **Ice**: in winter only Mirror Lake freezes (you walk on it); the sea stays open and you swim there.
- **The spirit wolf** (`callPet`, `stepPet` in `src/game.js`): any hero can call a helper with F or the wolf button. It bites what attacks its owner, stops it for a moment, and its owner takes a third less damage. It stays 150 s on easy, 70 on normal, 45 on hard, and rests 25 s. Each player runs their own wolf; others see it through the `pt` field of the player info.
- **Travel**: lit Lanterns, plus `WAYPOSTS` (the Star-post of Harrowmere) once a hero has touched them.

## The wardrobe

Ilse the Seamstress has a stall on the west side of the square. Trying on is free; you pay once for what you keep (most things cost nothing or a few gold) and can switch between what you own at any time. There are outfits (other bodies from `RIG` in `src/models.js`, still fighting like your own class), hats and capes (built in `src/models.js`: `HATS`, `CAPES`), and colours. The list and prices are `WARDROBE` in `src/data.js`; a hero's choice is saved as `c.look`, what they own as `c.ward`, and other players see it through the `lk` field of the player info. To add a hat: a builder in `HATS`, an entry in `WARDROBE.hat`, and its name `wd.h.<id>` in both languages.

## The story so far, and where it goes

`STORY.md` holds the plan for three acts and what the owner decided about it. Built from it on the first island: Fenna as a guide who can always say what to do and where (`ST.guide()` in `src/story.js`), Lanterns that start to flicker at dusk and need someone to stand by them, lost sparks to lead home, and the first chapter of each villager's own thread, which opens when they trust you and leaves something behind in the world (`src/act1.js`, quests `f1` and `t1` to `t7` in `src/data.js`).

## How devices find each other

`src/net.js` first tries a direct connection (PeerJS, WebRTC). When two devices cannot reach each other directly (mobile data, strict routers) it falls back to a relay: both sides pass their messages through a public MQTT broker over WebSocket (`BROKERS`, tried in order; a host listens on all of them). `?net=relay` skips the direct attempt, for testing. The brokers are free public services without any guarantee; replace the list with your own broker if you ever run one.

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
| `tests/` | Headless play-through, co-op, chronicle, season and sound checks (how to run them: `AGENTS.md`) |
| `AGENTS.md` | Handover for the next developer or coding agent: what the owner wants, how to build, test and hand over, what is open |

## Extending the map
1. Add a place to `PLACES`/`REGIONS` and a road to `PATHS` in `src/data.js`; shape its terrain in `height()` in `src/world.js`.
2. Add enemies to `ENEMIES` + `SPAWNS`, NPCs to `NPCS`, quests to `QUESTS`.
3. Add the names and dialogue for the new keys in both languages in `src/i18n.js`.
4. `npm install && ./build.sh`, then commit `docs/`.

Publish: `./deploy.sh` (needs the GitHub CLI, signed in with `gh auth login`).

Local test: `./build.sh && npx http-server docs` (add `?net=bc` to test multiplayer between two tabs of one browser).

## Game systems

- **Classes**: warrior and ranger fight with Strength and have three skills; mage and druid are weak with a weapon but cast four spells driven by Magic (`CLASSES`, `SKILLS` in `src/data.js`).
- **Attributes**: Strength, Agility, Magic, Vitality. Four points at creation, two per level; an origin adds two more and a small perk (`ORIGINS`). `calcStats` in `src/rpg.js` holds every formula.
- **Talents**: three paths of three talents per class (`TREES`); the effects are plain numbers read by `calcStats` and the skills in `src/game.js`.
- **Team play**: every class gives an aura to friends nearby (`AURAS`), and a skill leaves a class mark that a friend of another class can set off as a combo (`MARKS`, `hitEnemy`).
- "Choose for me" (`c.auto`) spends attribute and talent points automatically.

## The Company: one world for the whole family

- `src/company.js` keeps the **chronicle**: a list of deeds that only grows (`done`, `lit`, and decisions `q` with an exclusive key `x`), plus one card per hero. Every device has its own copy in its save.
- When two devices connect they exchange copies and combine them (`merge`): deeds are united, the newest hero card wins, and of two decisions with the same key the earlier one stands. New deeds are sent live (`cd`, `ch`, `co` messages in `src/game.js`).
- The world is read from the chronicle: which Lanterns burn, what was decided in each main quest, who was sent away. `applyWorld` in `src/game.js` shows it.
- A hero who was away when a main quest was finished hears the tale from the quest giver (`qStatus` returns `told`) and moves on with the story.
- `src/story.js` holds the story rules: the three ways (Brave, Kind, Clever), trust and hearts, what villagers tell at 1, 2 and 3 hearts, gifts, rumours, clues, and the verdict on who opened the door. The culprit is one of three villagers, picked from the Company's id, so it differs per family.
- Texts: `ch.*` and `out.*` (decisions), `tk.*` (villagers' own stories), `cl.*` (clues), `rk.*` (the verdict), `co.*` in `src/i18n.js`.

## Icons

The drawn icons come from [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors, licensed CC BY 3.0. `tools/build-icons.mjs` copies the ones listed in `tools/icons.txt` into `src/icons.js`.

## Character models
The people and humanoid enemies are [Mixamo](https://www.mixamo.com) characters and motion clips (Adobe). They were
downloaded as FBX, converted with FBX2glTF, then shrunk by `tools/build-chars.mjs` (textures to WebP, meshes simplified
and meshopt-compressed) and `tools/build-anims.mjs` (clips trimmed and packed into `anims.bin`). At load time
`src/chars.js` retargets the clips onto every skeleton, so one set of animations drives all ten models.
To add a character: export it from Mixamo in T-pose, run the two steps above, add it to `CFG` in `src/chars.js` and
point a look at it in `RIG` in `src/models.js`.

Mixamo's terms allow using these assets inside a game, but not passing the model files on as standalone assets -
keep that in mind before making this repository public.

## Villagers

Villagers share two Mixamo peasant models; `RIG` in `src/models.js` repaints regions of their texture (dress, sash, hair, shirt, vest, beard) so each looks different, and `NPCS` / `FOLK` in `src/data.js` give each a daily path with things to do (talk, sit, work). The village itself is built in `src/village.js`.

## Inside the houses

Every cottage can be entered. The rooms are built in `src/interiors.js` (`ROOMS`: one entry per house in `HOUSES`, with a kind and a size) and stand far outside the island at x > 300, where `height()` is one flat floor. A wall hides itself while the camera is behind it. Villagers with a `home` in `NPCS` go inside for the night (20:00 to 6:30) and stand or sit at that room's `spot`; shops have a counter that opens the keeper's shop at any hour.

## Creatures
Animals and monsters that are not human-shaped use their own skeleton and clips: any GLB with an idle clip and a
walk/run clip works. Run it through `tools/build-creature.mjs`, add it to `CREATURES` in `src/chars.js` (size, clip
names) and return it from `makeEnemyModel` in `src/models.js`. Attack lunges and falling over are done in code, so
the file does not need those clips.

The wolf is the Khronos glTF sample **Fox** - model by PixelMannen (CC0), rigging and animation by @tomkranis
(CC-BY 4.0), glTF conversion by @AsoboStudio and @scurest - recoloured grey.

## Credits for the landscape

Trees are grown with [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT). Bark, leaf, ground, rock, wood and plaster photos are CC0
(Poly Haven, TextureCan, ambientCG), taken from the npm packages `@dgreenheck/ez-tree` and `aframe-enviropacks`. Details: `static/tex/NOTICE.txt`.

## Credits for the characters

The five heroes were generated with Tripo (tripo3d.ai, free plan: public models, non-commercial use) and rigged with Blender by
`tools/rig/rig.py`. Villagers and some enemies are Mixamo characters.

The dragon: press G (or the dragon button) outdoors to call your dragon and fly; steer as on foot, Shift flies faster, the attack button
breathes fire, and G again lands on open ground. Nothing on the ground can reach you in the air. Every player has a dragon in their own colour.

Fighting: the basic attack is a chain of three different moves per class, and the third hits hardest. Every skill has its own motion and a moving
effect (a leap and a slam, ice that bursts out of the ground, roots, a falling meteor, a shield dome, smoke). An archer kicks away an enemy that
stands on top of her. The 26 motion clips come from Mixamo (see above).

Moving: the usual pace is a run. Hold Shift to sprint, press X to switch strolling on and off. On a touch screen a light push on the stick
strolls and holding it right out for a second sprints.

