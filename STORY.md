# Story proposal: three acts for Lanterns of Vael

Status: proposal of 10 December 2026. The owner has reacted to parts of it (see "Decided"); the rest still waits for his answer. Nothing in here is built yet, except Act 1.

## Decided with the owner (10 December 2026)

- **Fenna is the guide for the youngest player.** Any hero can always go to her (or call her) to hear, in plain words, what the current mission is, why, and where to go next. She is a character with her own humour and her own thread, not a help screen.
- **Co-op jobs** are in: tasks that are important but not hard, which the others must protect: carrying the lantern through the dark, leading trapped sparks out, finding hidden things.
- **No softening and no simplified text layer.** The youngest reads very well; the darker middle of Act 2 and the endings stay as proposed.
- **The darker middle stays, told heroically.** Retaking Brindel is a rescue: the villagers huddle together and wait for the heroes to relight the Hearth. The Gloom is eerie and hungry, never cruel or hopeless.
- **Harrowmere is essential.** Without a town that lives well in the dark, the central question has no tension.
- **Start with step 1** (story on the existing map), so the tone is tested at once and the threads are planted before the causeway opens.

## What the story is about

The game already says it in its lorestones: *light that is kept and never given grows hungry*. King Morvane had all the light of Vael locked into crystal so it could never leave him. The Gloom is not evil; it is light that was left alone too long. And the last lorestone warns: when the Hollow King wakes, "do not fight him with fear. He has plenty of that already."

That gives the whole story one question, asked three times and bigger each time: **do you keep the light, or do you give it?** First for a village, then for a country, then for a king. A family can answer it bravely, kindly or cleverly, which are the three virtues the game already counts.

## Act 1: The Dimming (exists, levels 1 to 12)

Relight the four Lanterns, free Sir Aldric, name who opened the Great Lantern's door. It ends with Mara seeing "a tower with no windows, and a crown of shadow" in the east.

What I would add to it, on the existing map:

- **A reason for the one who opened the door.** Each of the three suspects gets a motive that makes them human, not wicked: a voice promised each of them the one thing they had lost. Which of the three it was differs per family, as it does now.
- **The Gloom pushes back.** A lit Lantern needs tending; leave a region alone too long and it starts to dim, with a small co-op event to hold it. Home is never simply "done".
- **Villager threads, first chapters** (see below).

## Act 2: The Road East (new land, levels 12 to 17)

The Great Lantern's light shows a causeway east of Mistmoor that nobody remembered. Beyond it lies the mainland.

- **Harrowmere, the town without a Lantern.** Fishers who steer by the stars and never wanted the king's light. They think Brindel's Lanterns *caused* the Gloom, and they are half right. A second home base with its own people, shop, inn and opinions. The family can win them as allies, trade with them, or stay strangers; later help depends on it.
- **The Deepworks.** The workshop under the hills where the Lanternwrights built the Lanterns: the first real dungeon. Rooms that ask for more than fighting: mirrors and light beams to aim, trapped sparks to lead out, guardians that only fall when two classes work together. Here the cut-out pages turn up, and the truth: there were not four Lanterns but five. The fifth is the king's vault.
- **The turn in the middle.** The person your family judged in Act 1 comes back. Named rightly and sent away: they now carry the Hollow King's lantern as his Herald, and can still be won back. Named rightly and forgiven: they come with you, and know the way. Named wrongly: you meet the innocent exile in Harrowmere, and while you are away the real one puts out the Hearth, so you return to a Brindel under the Gloom and must retake your own village together. Three different second acts from one choice the family already made.

## Act 3: The Windowless Tower (levels 17 to 20)

- **The Starless Waste.** Around the tower nothing gives light. One hero carries a lantern (the carrying from the Christmas mission, used in earnest); the others guard them. Step outside the light and the Gloom takes your strength.
- **The tower.** Each floor is something the king could not let go of: his light, his memories, the voices of people who left. Short floors, each with its own rule, ending with Morvane himself: a crown and a wanting.
- **Three endings, chosen by what the family has been all along.**
  - *Brave*: break the crown. The hardest fight in the game.
  - *Kind*: give him a light. Every hero gives up something real of their own, and he lets go.
  - *Clever*: open the vault from inside with the Lanternwrights' pages, then get out before the tower falls.
- **Afterwards.** Night comes back to Vael, with stars. The world stays playable and changed, and the family can begin a new chronicle: a different culprit, different choices, a harder Gloom.

## Sub stories

**Every villager gets a thread of three chapters**, opened by trust (the hearts that already exist), with an ending that changes something you can see:

| Who | Thread |
| --- | --- |
| Mara | She was the Lanternkeepers' errand girl and has kept one secret about that night for sixty years. |
| Bram | His father forged the hinge of the Great Lantern's door. He wants to forge something that gives light instead of locking it up. |
| Wil | A remedy for the Gloom-sick; her hardest patient lives in Harrowmere. |
| Tobias | The cut-out pages. Who cut them, and was it right to? |
| Roos | The night she blew the horn and nobody came. She builds a real watch, and the village defence grows with it. |
| Joris | His fields remember the years without night. Seed from the mainland, and a harvest that depends on the season. |
| Fenna | She wants to be a Lanternkeeper. The thread for the youngest player: she becomes a small companion with her own ideas. |
| Hilde | Her inn fills with travellers once the causeway opens: the source of rumours and bounties from the new land. |

**Every region gets one tale of its own** that has nothing to do with the main story: a drowned bell in Mirror Lake, the wisps' side of the Mistmoor, what the golem was guarding. Two for each new region.

## More levels, and why they would matter

- Level cap from 12 to 20, raised with each act.
- Each class gets a signature skill around level 14 and a co-op skill around level 18 that only works with another hero nearby; a fourth row in the talent trees.
- New enemies that need new answers, not bigger numbers: shield bearers who must be flanked or broken by a combo, light-eaters that drain you outside lantern light, callers who must be reached first.
- Gear and materials that only exist in the new regions, and a reason to go back to old ones.

## How big the world gets

The island stays as it is. Act 2 and 3 add the mainland to the east: three outdoor regions, one dungeon and the tower. Roughly a doubling of the ground you walk on, but each piece is only as large as its story needs. Dungeon rooms and tower floors reuse the technique of the house interiors.

## What is built (step 1, 10 December 2026)

- **Fenna the guide** (`ST.guide()` in `src/story.js`): at the top of the quest panel and as her first dialogue option. She says what the mission is in her own words (hand-written lines `gd.<quest>.<step>` for the main story, the sparks and Christmas; a general sentence for everything else), where it is (direction, region, distance), what to do when nothing is in hand, and which villager would tell more to a friend.
- **The Gloom pushes back** (`tickDim` in `src/game.js`, helpers in `src/act1.js`): at dusk, at most once per in-game day, a lit Lantern may start to flicker. Its region turns half gloomy; standing within 8 m for about 24 seconds steadies it while waves come for whoever stands there. Nothing is ever lost: an ignored Lantern just keeps flickering and cannot be travelled to.
- **Lost sparks** (quest `f1`, Fenna's thread): seven sparks in the meadows; called, they follow you, gloomlings come after them, three delivered to the Hearth finish it. Other players see your sparks.
- **First chapters of the villager threads** (quests `t1` to `t7`, opened by trust via `trust: [npc, hearts]`): Mara's cairn for Aldric, Bram's lantern, Wil's sleeper, Tobias's cut pages, Roos's watch, Joris's field, Hilde's full inn. Four leave something visible behind for the whole Company (`src/act1.js`): the cairn on Stormcrest, Bram's lantern at the smithy, the watch fire, the crop.
- **Motives**: the one who opened the door explains why at the verdict (or leaves a letter when the wrong one was named); Mara repeats it afterwards (`mo.*`).

Not built from step 1: region tales, second and third chapters of the threads, any change to how the verdict plays out.

## What is built of step 2 (14 December 2026)

The causeway, the mainland's ground with the Saltmarch, the Ashen Downs and the shut King's Gate, Harrowmere with Sille, Dirk and Captain Hale, the Star-post as a travel point, enemies of level 11 to 14 and a level cap of 15. Story: `m6` "The Road East" (Mara sends you; Sille tells Harrowmere's side) and `m7` "Strangers in the Dark" (earn the town's trust; Hale tells of the light beyond the King's Gate), a side quest from Dirk, and on the island the hamlets with one tale each (the drowned bell, wolves at Woodend). Not built: alliance choices with Harrowmere, signature skills, the Deepworks, the return of the one the family judged, house interiors in Harrowmere.

## Building it in steps that each stand on their own

1. **Story on the map we have**: motives, the Gloom pushing back, first chapters of the villager threads, region tales. No new land.
2. **The causeway and Harrowmere**: new region, new people, levels to 14, new enemies, signature skills.
3. **The Deepworks**: the dungeon and the truth, the return of the one you judged, levels to 17.
4. **The Waste and the Tower**: the last act, the three endings, the world afterwards, levels to 20.

## Questions for the owner

1. Is the darker middle (someone from the village turning up on the other side, coming home to a Brindel in the Gloom) right for the youngest player, or should it be softened?
2. Do you like a second town whose people disagree with Brindel?
3. Start with step 1 (more story where we already are) or go straight to new land?
