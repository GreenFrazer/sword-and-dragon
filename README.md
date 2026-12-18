# Sword & Dragon — Ashes of the Wyrm

A single-file, zero-dependency 2.5D action RPG that runs in any modern browser, desktop or mobile. Your hero fights on their own; you decide where to stand. Survive wave after wave across four biomes, defend villages, recruit companions and slay a dragon every third wave.

Everything is procedural: graphics are drawn on an HTML5 canvas, and sound effects and music are synthesised with the Web Audio API. There are no image or audio files.

## Play

**Online:** https://greenfrazer.github.io/sword-and-dragon/ (GitHub Pages, served from `main`).

Or open `index.html` locally in a browser.

- **Desktop:** double-click the file, or serve the folder with any static host.
- **iPhone / iPad:** open the link above in **Safari**, then Share → **Add to Home Screen** for a full-screen app that keeps your progress. The repo includes a web app manifest, icons and a small offline service worker for this. Document viewers and in-app previewers usually block saved data (see [Saving progress](#saving-progress)).

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | WASD / arrow keys | Drag anywhere |
| Dash | Space | DASH button |
| Spin attack (breaks shields) | E | SPIN button |
| Parry (reflects arrows and fireballs) | R / Shift | PARRY button |
| Meteor Storm | Q (charges as you fight) | METEOR button |
| Cast (bolt that pierces up to 3 foes, 3 charges) | F | CAST button |
| Pause | P / Esc | ❚❚ button |
| Mute | M | 🔊 button |
| Arrange controls | Pause → ARRANGE CONTROLS | Pause → ARRANGE CONTROLS |
| Rebind keys and controller | Title → CONTROLS, or Pause → KEYS & PAD | Title → CONTROLS |

**Controls:** on the title, **CONTROLS** holds everything: arrange the touch buttons on the War Table, pick a key set (**Classic** WASD, **Arrows**, or **IJKL**), and rebind any key (two per action). Esc always pauses and Enter always confirms.

**Controllers:** pair an Xbox, PlayStation, Switch Pro or MFi controller (iPad included) and press any button. The left stick or D-pad moves, A/✕ dash, B/○ parry, X/□ spin, Y/△ cast, RT/R2 meteor, LB/L1 wall, RB/R1 fire, LT/L2 tower, Start pauses. The pad runs every menu too: the D-pad moves a gold ring, A chooses, B goes back. Every button can be remapped in CONTROLS, and the button tags and hint bar switch to whatever you last played with.

**Rumble:** with a controller, hits, kills, parries, meteors, charges and slams rumble, and so does being hurt (harder the more it hurts). Set it Off, Soft, Full or Strong in CONTROLS. Browsers decide whether controllers can vibrate: Chrome and Edge (Windows, Mac, Linux, Android) and Safari on a Mac can; iPhone, iPad and Firefox can't, and the panel says so.

**Phone vibration (Android):** playing by touch on an Android phone, the phone buzzes when you're hurt (longer for bigger hits), when you parry, when you slay a dragon and when you fall. It uses the same Off/Soft/Full/Strong setting in CONTROLS. iPhones can't vibrate from a web page.

**The War Table:** pause and tap **ARRANGE CONTROLS** to lay out the buttons your way. Pick a grip: **Sword Hand** (the wheel round the right thumb), **Shield Hand** (mirrored for the left hand, the map moves right), **Twin Grip** (skills on the right, Wall/Fire/Tower on the left) or **Free Hand**: drag any button anywhere and use − / + to size it. Your layout is saved and travels with your save code.

Your weapon attacks automatically. Arrows and fireballs are not turned aside on their own: time a **PARRY** (R or Shift, or the PARRY button) as one lands to strike it back at your foes. It also turns aside a frontal blow, and it has no cooldown: it works whenever you press it. Spin still sweeps shots away too.

## Features

- **Last Stand Replay:** when you fall, THE FALL opens with the last eight seconds of your hunt playing back, the final moments in slow motion and stamped with what killed you. Tap **SAVE CLIP** to turn it into a video and share it (or save it), straight from the game.
- **Voices of the Field:** the field talks back. The Herald calls you over and briefs each bounty, villagers scream when raiders reach their walls and cheer when the wave is won, goblins jeer, panic and break, allies cry out when they fall, the nemesis taunts you with the gear it took, and each named wyrm answers its title card with what it has done to your line, which your hero answers. Lines appear as speech scrolls tied to the speaker, typed in letter by letter and spoken in a synthesised babble with each voice its own pitch. Pause → **VOICES** switches between ON, TEXT (no babble) and OFF.
- **Photo Mode:** pause and tap **PHOTO MODE**. The world freezes and every panel goes away: drag to frame, pinch or ± to zoom, choose a grade (Illuminated, Noir, Ember, Frost, Tapestry), add a gilded frame with your hero's name, wave and land, and capture a picture to share.
- **Battle Camera:** the camera frames the fight. When a crowd gathers, a rare beast stalks in or the wyrm lands, it pulls back to show them all and leans towards the danger, then eases back in when the field is quiet. Pause → CAMERA · AUTO / FIXED switches it off.
- **House Heraldry:** in the Muster, **TAKE ARMS** opens the herald's table. Choose a field, a charge (wyrm, mullet, cross, crescent, flame, tower, sword, sun) and a metal: your arms are painted on your hero's cape and shield, for every heir of the line, and travel with your save.
- **The Wyrm's Hoard:** after your first hunt, embers gather in a hoard on the title while you are away, faster the deeper your best run, and it is full after 12 hours. Tap **CLAIM** to pour them into the Forge. It is all on your device; nothing is sent anywhere.
- **The Pit (the daily game):** a different game from the hunt: one fixed arena, wave after wave, and how long can you last. Everything grows with every wave (more foes, more health, more bite, faster spawns) and every third wave a curse falls on the pit for good. The arena and the curses come from the date, so every hunter faces the same pit. There are no villages, quests or blessing screens: one unbreakable merchant's house stands in the arena, in a new place each wave. Walk to its door for healing draughts, extra health (+25, up to six times), a few low-level blessings (rank 3 at most, six a hunt) and to sell logs; you can still fell trees for gold and build walls. Your best descent of the day is kept and shares as a Wordle-style trail (🟩 wave, 🟪 curse wave, 💀 the fall). Your day streak has **Frost Freezes**: one mends a missed day, and you earn one on every 7th day (hold two). A pit death is not the hunt's: no nemesis, grave or fallen hero. Nothing leaves the device.
- **The Living Floor (Pit traps):** the Pit's floor fights back, and it hurts foes as much as you, so luring them in is the game. Some traps **stay** where they first appeared (the old spike plates, the Flame Wheel); others **roam** in real time: *Burrowing Spikes* burst up, sink and tunnel to a new spot (wave 1), the *Flame Wheel* sweeps two arms of fire round a brazier and gutters before it turns the other way (wave 2), *Sinkholes* crack open under crowds or near you and swallow ordinary foes (wave 4), the *Lava Wash* glows orange down a lane for 2 seconds and then floods it: a touch takes **half your health**, so below half it kills, and you burn (wave 5), and the *Rolling Stone* ploughs down a lane of red chevrons (wave 7). Foes sent to the floor are counted on your share.
- **The Heir's Grave:** a fallen hero is buried where they died. When a later hero reaches that wave, the grave stands in the field with an ember glow, a minimap marker and an arrow. Walk onto it for a third of the gold they carried, a rank of their finest blessing for the rest of the run and a mending. The title's briefing tells you where a hero lies. One grave waits at a time (a later fall replaces it only if it went as far), your own run can't collect the grave it just made, and the Daily Hunt has none.
- **Trials:** every sixth wave from wave 7 (7, 13, 19, ...) is an objective wave instead of an ordinary one, cycling three kinds and getting harder each time. *Hold the Bridge*: foes pour over a river and only cross by the planks, and runners race for the gate behind you, so let no more than a few slip past. *Ember Run*: take a dying brand and carry it from pyre to pyre before its fuse burns out (a hit shortens it, each pyre blasts foes back, three tries). *The Last Beacon*: chop trees, feed the logs to the beacon, then hold it against the horde while it burns. Winning pays gold, loot, a heal and embers; losing only loses the prize. Never in the Pit, never a dragon wave.
- **The Ballad:** every run is a story. Your hero has a name and is one of a line (Cedric of Brackenridge, the third of the line). A bard turns the most notable thing in each wave (a dragon slain, a village saved or burnt, a named beast, a close call) into a verse, inked across the blessing screen. When you fall, the whole song is written out as an illuminated manuscript with an epithet you earned (the Wyrm-Slayer, the Tail-Cutter, the Brief), the blow that ended it, and the heir who takes up the sword next. Share the ballad as text. It survives run saves.
- **The Reclaiming:** the foe that kills you becomes your nemesis and steals your best piece of gear. Slay it in a later run and your stolen relic plants itself in the ground as a burning shrine; the wave will not end until you walk to it (an arrow, a minimap beacon and a prompt lead the way). Reach it and the relic rises to your hand, then a card sets it beside what you carry, stat by stat: wield it again, or keep your current piece and sell the relic.
- **The Legend Card:** when you fall, the game paints a portrait poster of your run from the run itself: the real frame of your hero toppling under the killing blow, framed in a gilded arch with your killer's name, and a **Glory** medallion holding the moment your finest kill landed (a dragon, your nemesis or a rare beast). Your ballad's name, epithet and death verse, the wave and your stats sit around it. Tap the card to share it with a challenge link.
- **Solid bodies:** nothing is a ghost. You, your allies and every foe have a body with a weight, so you shoulder goblins aside but a brute barely budges, and your dash barges through a crowd but stops dead with a THUD against a rare beast or the wyrm. The dragon is a real shape on the ground (body, chest and every link of its tail), so you walk round it, never under it, your blade lands on whichever part is in reach (a cut on the tail always counts as a blow from behind), and it only bites from its jaws: its flanks are safe from teeth. While it rages its hide is white-hot and sears anyone leaning on it; the tail stays cool. Knockback now has somewhere to go: a foe flung into a tree, a house, a barricade or another foe is **slammed**, hurt and dazed, and bowls over whoever it hits (a new Feat of Arms, *Bowled Over*).
- **Four biomes** (Emerald Meadow and three more) with their own dragon bosses, ground art, weather and music.
- **Waves and bosses:** a dragon with multi-phase attacks every third wave. Its fire breath is long and sweeps after you, its fireball volleys are wide, and breath and landings leave the ground burning for a few seconds. The wyrm marks the land as it fights: clawprints gouged at each stride, the ground scorched black and smouldering where its breath passes, molten scale dripping from an enraged wyrm, and its roar, take-off and landing blowing the grass and trees flat in a ring. Its eyes leave a burning streak as its head whips round. It is heavy and turns slowly, so you can slip behind it, but linger at its back and it coils its tail (a glowing crescent marks the ground) and whips it round, flinging you, your allies and its own minions aside: dash through it or step out of reach. Blows from behind crack the tail, and enough of them **sever it**: the tail thrashes on the ground, the wyrm reels, spills gold and loot, earns you embers and can never sweep again. At a third of its health it makes its **last stand (Skyfire)**: its wings blast you back, the sky darkens and it takes to the air, marking burning lanes straight through where you stand and strafing them three times, raining fire and leaving them alight. Get out of the lane. Spent, it crashes down on your spot (get clear of the circle) and lies **grounded**, hurt by its own fall and open to a long punish.
- **Village defence:** raiders attack houses and villagers; save them for gold and a chance to recruit a companion (squire, ranger or cleric). Fallen companions leave a grave you can revive them at. Any house still in ruins when the wave ends is billed to you (25 + 6 gold per wave each), so rebuild with timber first.
- **The merchant:** between waves a travelling merchant offers a random two or three hired hands (Sellsword, Archer, Healer, Elf Archer, Elf Swordsman). Some let you choose a 1–3 wave contract; others will only sign for a fixed term. Two random brews or charms are on sale, and you may buy one per visit. Houses are solid: you, your companions and the raiders walk round them, behind or in front.
- **Weapons:** Longsword, Greatsword, Twin Daggers and Spear, each with different speed, reach and crit.
- **Loot:** rare, modest gear in weapon, armour and trinket slots with Common to Legendary rarity, random bonuses and legendary effects. Spike traps and TNT hurt you and your companions as well as your foes. A lit barrel shows its (large) blast radius as a red warning circle on the ground. TNT is touchy: anything that walks up to a barrel (you, foes, companions, villagers) lights a short fuse, a strike right beside it sets it off at once, and blasts, meteors and fire (dragon breath, fireballs, burning ground) light it too. Healing potions are scarce (+25 HP).
- **Two towns:** from wave 5, village waves defend two towns (3 houses and 2 houses) on opposite sides of the map. The raid is much bigger, and enemies come in from the edge nearest each town and favour their own town's houses, so beating one raid never ends the wave. Off-screen arrows are labelled A and B.
- **Timber:** stand still near a tree and the hero fells it (enemies always come first). Logs are carried (up to 12) and mend or rebuild village houses when you walk up to them; villagers fetch loose piles and haul them to the houses too. Surplus sells at the merchant. Stumps regrow after two waves.
- **Woodcutters:** on waves without a village, a small camp appears with three townsfolk who collect abandoned log piles (after about 6 seconds, so you get first pick) and flee from any enemy that comes close. Their stockpile is yours: walk up to the camp, or they bring it to the next village wave.
- **Blood Moons:** from wave 4, some plain waves turn crimson and dark, with a bigger swarm, red-eyed foes, more elites and double gold (plus bonus embers). Every foe is tougher under the red moon, and its brutes rise as hulking **Blood Champions**.
- **Elite enemies** (Swift, Vampiric, Volatile, Guarded) that often drop loot.
- **The hero's shield:** every hero carries a shield that blocks some hits from the front (12% at the start); a block halves the hit. Temper it at the merchant, up to level 5 (36%) for the run. Dash is a **Shield Bash**. The merchant offers two temporary shield power-ups per visit (buy one): **Warding Rune** (+15% block), **Bulwark Oil** (blocks stop the whole hit), **Spiked Rim** (blocks strike back), **Sunward Aegis** (block from every side), **Mirror Polish** (blocked arrows and fireballs fly back), **Mending Boss** (blocks heal 4%) or **Quaking Bash** (your Dash hit sends a stunning shockwave). Spikes and TNT can't be blocked.
- **Barricades and campfires:** spend logs from felled trees in the field. **WALL** (3 logs, B) drops a wooden palisade in front of you: foes can't walk through it, so they hack at it or go round, and it stops arrows and fireballs. TNT and bombers break it, and dragons smash straight through. **FIRE** (2 logs, C) lights a campfire for about 20 seconds: it heals you and your companions nearby, lights up the dark, keeps ordinary foes away (brutes and elites are braver, dragons don't care) and burns any that get too close. Don't light one next to TNT. Logs still in hand when the run ends are burnt to charcoal for the Forge: 2 embers per log carried and 1 per log at the woodcutters' camp, so keeping them is an alternative to selling them.
- **Watchtowers:** on village waves, stand beside a town and a **TOWER** button appears (6 logs, T). A villager archer climbs up and shoots the nearest foe within range. One tower per town; raiders can hack it down, bombers and dragon fire batter it, and it falls if its town does. It lasts the wave.
- **Provisions:** once the Forge is mastered, embers still have a use. Under the Forge, pack provisions for your next new hunt: **Bundle of Logs** (6 logs, 60), **War Chest** (150 gold, 90), **Berserker's Flask** (Berserker Brew for 2 waves, 70) or **Sworn Sellsword** (a hired sellsword for 3 waves, 120). They are used up by that hunt (a resumed saga doesn't spend them), so you can pack again every run.
- **Twin daggers and vambraces:** with no hand free for a shield, a dagger hero wears parrying vambraces. They parry a little less often (about 85%) but from the front and both flanks, even mid-spin. Each parry halves the hit and opens a **Riposte**: for a moment every strike is a certain crit. Dash becomes a **Shadow Step** that slashes every foe you pass (and opens a Riposte too).
- **Combo moves:** chain the action buttons quickly. **Shield Bash** (Dash into foes), **Whirlwind Rush** (Dash → Spin), **Arcane Fan** (Spin → Cast) and **Starcall** (Cast → Meteor). They're listed in the Chronicle and on the pause screen.
- **Feats of Arms:** small skill trials in every run, each paying a prize the moment you finish it. **Return to Sender** (parry 5 arrows or fireballs back), **Turned Aside** (parry 3 blows), **A Taste of Their Own** (kill 3 foes with their own shots), **Reaping Whirl** (a spin that slays 3 or more, twice), **Combo Artist** (4 Whirlwind Rushes, Arcane Fans or Starcalls), **Skewer** (a Cast bolt through three foes, 3 times), **Shieldbreaker** (5 shields), **Stampede** (4 Cavalry Charges) and **Untouchable** (clear a wave without a scratch). Each can be done again at a higher target: the first rank pays gold, the next embers, and so on. Progress and prizes are listed in the Chronicle and on the pause screen, and survive run saves.
- **Potions** are picked up only when you're hurt; at full health they wait on the ground.
- **Blessings and Evolutions:** after each wave pick one of two small blessings (shuffled every time), plus special Evolutions when a build is complete. Every blessing grows stronger with each rank and, at its last rank, crowns into a **Mastery** that changes how the hero fights: Kingsblade (execute), Colossus (stagger), Blood Tide (overflow healing becomes a ward), Thunderlord (lightning every 4th swing), Unbreakable (no blow takes more than 10% of your life), Phantom Stride, Deathmark (triple crits), Sworn Brotherhood and Skyfall. The card shows the Mastery waiting at the end of each line. A shield tempered to level 5 gains **Retribution** (vambraces: **Blade Storm**): every 4th block blasts nearby foes. The Forge runs to level 10, and maxing a row forges a **Masterwork** (Heartwood, Forgemaster's Edge, Golden Touch, Phoenix Wind). Every value before and after is recorded in `docs/POWER_LEDGER.md`; `docs/POWER_REVIEW.md` explains the balance.
- **The Wyrm's Pact:** once your hero has outgrown the hunt, choose a Pact rank in the Hunt Briefing. Each of the ten ranks adds a harsher rule (tougher, faster, keener foes; more elites; fiercer dragons; weaker healing; no second chances; a Rare Hunt every wave) and multiplies the run's embers (+15% a rank, ×2.5 at Pact X). Reach wave 10 under a rank to **seal** it, earn its bounty and open the next. Your best sealed Pact shows on the title screen.
- **The Stable:** the first three waves are fought on foot. Slay the first wyrm and a warhorse gallops onto the field at wave 4; every wyrm after teaches it more. I Palfrey (wave 4): ride and charge. II Courser (wave 7): **Trample**, at speed you ride down grunts, archers and bombers without stopping. III Destrier (wave 10): **Ride Through**, a charge keeps you in the saddle, three charges a ride. IV Barded Charger (wave 13): **Barding** soaks the first blow of each ride, and the whistle is quicker and works closer to foes. V Thunderhoof (wave 16): **Thunder Charge**, a full-momentum charge splits the ground in a cone ahead and hits the wyrm twice as hard. **Momentum** (the gold ring under the hooves) fills over a straight gallop and spills on sharp turns; the charge scales with it, so line up a long run. Each rank is announced with a banner and listed under THE STABLE in the moves list.
- **Warhorse and Cavalry Charge:** from wave 4, walk with no foe nearby and the hero whistles up a warhorse (a short cast bar over their head). Mounted, you ride about 70% faster, which makes crossing between two towns quick. Gallop into a foe for a **Cavalry Charge**: a big hit to everything nearby that stuns, flings foes and shatters shields, then the hero leaps from the saddle. Taking a hit throws you off (dazed), reining in beside a foe makes you dismount to fight, and reining in to a proper halt facing a tree hops you down with the axe (a quick pause, or a tree beside or behind you, doesn't). Riding past trees never throws you off, and while you've been chopping and are still among the trees the hero won't whistle the horse back, so you can work a grove on foot; step out of the trees and the whistle starts at once. Lifting your thumb for a moment pauses the whistle rather than restarting it. No button needed, so it works the same on touch.
- **Rare Hunts:** on some non-boss waves (from wave 2) a named **Rare Elite** stalks in with a silver nameplate, a ★ on the minimap and an off-screen arrow. It fights like a raid boss in miniature, with telegraphed abilities you beat by where you stand: **Flame Pools** under your feet (they burn other foes too, so lure the pack in), a **Leaping Slam** onto your spot and a **Frontal Cleave**. At half health it rallies minions; at a quarter it runs for the map edge, and if it gets there it escapes with its hoard. Slay it for a high-rarity loot drop, a gold shower and +30 embers.
- **Herald's Bounties (quests):** on non-boss waves from wave 2, a Herald waits near you with a glowing gold **!**. Walk up to accept a bounty suited to the wave (slay archers or brutes, break shields, fell trees, smash crates, land Cavalry Charges, hit a combo, kill the rare, or slay foes without being hit). A quest tracker shows progress; when it's done the Herald shows a gold **?**: walk back for gold, an item, a heal and +15 embers. A finished bounty is still paid if the wave ends first; an unfinished one is lost.
- **Cast** ability and the **Meteor Storm** ultimate. A Cast bolt pierces up to three foes (full, 80% then 60% damage) and bursts on the third.
- **The Forge:** embers earned every run buy permanent upgrades (Vitality, Might, Fortune, Second Wind) and unlock weapons. Stronger weapons need a best wave first (Spear wave 10, Twin Daggers wave 15, Greatsword wave 20) as well as their ember price (400 / 650 / 900).
- **Visual effects:** a sun that arcs across each wave casting long shadows from everything (the dragon's shadow sweeps the ground when it flies), dynamic lighting, bloom, colour grading, weather (rain, storms, blizzards, ash), fog, fireflies, animated grass, a boss intro and a custom animated title screen. Where the browser has WebGL2, the post effects (bloom, heat haze, shock refraction, lens split, tilt-shift) run together in one GPU shader, so phones keep them all and get a true bright-pass bloom. At night every light is coloured (firelight orange, bolts violet) and campfires, burning houses, the wyrm and falling comets throw their own shadows from trees, houses and figures. Edges facing a flame catch its light, and on the GPU thousands of embers rise from fires, the wyrm breathes a cone of sparks and comets burst in showers. The wyrm rears back with wings raised before it breathes, its throat glowing, then pours a roiling shader flame; it shakes the ground as it walks, blows out dust on take-off and landing, and bursts into embers when slain. Pause → RENDERER shows whether the GPU or the canvas is drawing and lets you switch to compare.

## Saving progress

**Your run (the Waystone):** every time you clear a wave, the whole run is inscribed at a waystone: wave, hero, blessings, evolutions, gear, companions, gold and buffs. The merchant screen shows it, with **Rest Here** (save and quit) and **Save to Files** (a save scroll, below). Next time, the title screen offers **Continue · Wave N**. When you fall, **Rise Again** gets you up where you fell, mid-wave, for a share of your gold (40%, rising 15% each time); if you can't pay you rise penniless and 15% weaker for the rest of the run. **New Run** starts afresh. Pausing mid-wave offers **Save & Quit**, which resumes from the start of that wave. Falling in battle ends the saga.

**Your legend:** embers, Forge upgrades, unlocked weapons, feats and best wave save themselves in the browser's `localStorage`, and the game asks the browser to keep that storage from being cleared.

**Save scrolls (backups and other devices):** the title menu's **Save & Load** keeps everything (your legend and any saga waiting at a waystone) in one small `.json` file.

- **Save to Files:** on iPhone this opens the share sheet. Choose *Save to Files* and pick iCloud Drive to have it on all your devices, or AirDrop it. On a computer it downloads.
- **One save file, sealed after every wave:** every save is called `sword-and-dragon-save.json`. In Chrome or Edge on a computer, the first save asks where to keep it, once; after that **Save Now** overwrites that file without asking, and the game seals it by itself after every cleared wave (a wax seal stamps the corner). **Change Location** picks a new place, **Unbind** forgets it, and autosave can be switched off. After a restart the browser may ask once to let the game write the file again; that is asked when you tap Begin or Continue, never mid-fight. Safari, iPhone and Firefox can't remember a folder: the scroll keeps the same name (on iPhone pick the same folder in Save to Files and tap *Replace*), and the waystone's Save to Files button glows once a few waves have gone unsaved. Saving never touches the network.
- **Load Save File:** pick the scroll (on a computer you can also drop it onto the title screen). Your current progress is only replaced after you confirm.
- This is the way to move between Safari and the Home Screen app (iOS keeps their storage apart), and to keep progress in viewers that block saving.
- **Other ways** has a copyable save code and a link. Old save codes, save files, `#save=` and `#run=` links all still load.

The merchant's waystone, the saga panel and the game-over screen have the same **Save to Files** button.

## Project layout

```
index.html        The built, playable game (single file)
manifest.webmanifest, sw.js, icons/   Home Screen app settings, offline cache, icons
src/              Source parts, concatenated in order by build.sh
  p0_head.html    HTML, CSS and HUD / modal markup
  theme.css       UI theme (also inlined into p0_head.html)
  p1_core.js      Setup, audio, biomes, ground art, input
  p2_logic.js     Game state, upgrades, waves, damage, effects
  p2b_village.js  Villages and companions
  p3_sim.js       Simulation, camera, enemy and boss AI, main loop
  p4_render.js    Rendering and HUD updates
  p5_gear.js      Weapons, Forge, loot, elites, evolutions, Cast
  p5b_mount.js    Warhorse mount and Cavalry Charge
  p5c_rare.js     Rare Hunts: named rare elites, their abilities and rewards
  p5d_quest.js    Herald's Bounties: quest giver, quest pool, tracker
  p5e_shield.js   The hero's shield, blocks, parry and combo moves
  p5f_build.js    Barricades, campfires and watchtowers
  p5g_party.js    Party cards, buff orbs, compact phone crests, see-through HUD
  p5h_command.js  Command wheel: skill rings, cooldown sweeps, cast gems, combo prompts
  p5i_mastery.js  Blessing Mastery: capstone powers at each blessing's last rank
  p5j_pact.js     The Wyrm's Pact: opt-in difficulty ladder with ember rewards
  p5n_tail.js     The Wyrm's Tail: heavy turning, rear tail sweep, severable tail
  p5o_ballad.js   The Ballad: a named hero of a line, a verse per wave, an illuminated manuscript and heir on death
  p5p_feats.js    Feats of Arms: repeatable skill trials (parry shots back, shieldbreaker...) paying gold or embers
  p5q_bodies.js   Solid bodies: weighted shoving, the wyrm's footprint, reach to the body, slams, searing scales
  p6_fx.js        Lighting, bloom, weather, fog, music
  p6b_ambience.js Ambient life and sound
  p6c_canopy.js   Wind, gusts, painterly trees, grass and drifting leaves
  p6d_terrain.js  Baked terrain: hill-shaded land, roads, ponds, biome detail
  p6e_beasts.js   Articulated dragons and fallen foes
  p6f_folk.js     Townsfolk with trades (villagers and woodcutters)
  p6g_banner.js   Heraldic ribbon banners for wave, boss, quest and rare announcements
  p6h_arts.js     Signature Arts: special-move VFX (spin vortex, comet meteors and craters, cast runes, combo cut-ins)
  p6i_sever.js    Severing Blows: killing blows cut foes in two; slow-motion final cut of each wave
  p6j_trails.js   Blade ribbons: the hero's weapon paints a swept trail of light that follows the real blade
  p6k_sky.js      Skyfire: the dragon's last stand, strafing fire lanes and a crash landing
  p8a_titlebg.js  Animated title-screen backdrop
  p8b_menu.js     Title menu (Muster, Forge, Chronicle)
  p8c_saga.js     The Waystone: run saves, Continue, carry-a-run links
  p8d_scroll.js   Save scrolls: Save & Load panel, save files, codes and links
  p8g_seal.js     The Bound Scroll: one save file, remembered location, autosave each wave
  p8h_wartable.js The War Table: move, resize and regrip the command wheel
  p8i_keys.js     Controls panel: key sets, key bindings, controller column, War Table from the title
  p8k_pad.js      Controllers: Gamepad API play, menu focus ring, remappable buttons
  p8l_pit.js      The Pit: the daily arena survival game, curses, merchant house, best of the day, Frost Freeze streak
  p8m_grave.js    The Heir's Grave: the fallen wait on the wave they reached, with gold and a blessing echo
  p8n_trials.js   Trials: Hold the Bridge, Ember Run and The Last Beacon, objective waves every sixth wave
  p8o_halls.js    The phone CTA that follows the menu, the Pit's descent card, the Codex, the merchant's counter
  p8p_floor.js    The Living Floor: the Pit's trap engine (roaming and anchored traps, lava, sinkholes, boulders)
  p7_start.js     Game start-up
build.sh          Assembles src/ into index.html
tests/sim7.js     Headless simulation test (Node.js)
tests/wood7.js    Headless timber scenario test (chop, haul, repair, regrow)
tests/saga7.js    Headless run-save test (waystone, resume, carry link, death)
tests/scroll7.js  Headless save-scroll test (file round trip, old codes and links, junk refused)
tests/pit7.js     Headless pit test (rules, growth, curses, merchant house and shop, record, freezes)
tests/floor7.js   Headless Living Floor test (roam vs stay, every trap, lava's half-life blow, blame, share, save code)
tests/grave7.js   Headless heir's-grave test (record, echo, replacement, claim, dailies, save codes)
tests/trial7.js   Headless trials test (schedule, river and gate, brand and pyres, beacon fuel and burn, rewards, scaling)
tests/seal7.js    Headless bound-save-file test (pick once, silent overwrite, autosave, permission, change, unbind)
tests/towns7.js   Headless two-town test (layout, raids, wave length)
tests/mount7.js   Headless warhorse test (no horse before wave 4, summon, gallop, momentum, charge, dazed, tree dismount, every Stable rank)
tests/dive7.js    Headless dragon dive test (landing spot fixed at take-off, dodgeable)
tests/tail7.js    Headless wyrm's tail test (rear sweep, dash dodge, severing)
tests/sky7.js     Headless Skyfire test (strafing lanes, crash, grounded)
tests/rare7.js    Headless rare-hunt test (abilities, pools, rally, flee, hoard)
tests/quest7.js   Headless quest test (every bounty type, turn-in, courier, failure)
tests/build7.js   Headless barricade, campfire and watchtower test
tests/cast7.js    Headless cast-bolt test (pierce three foes, then burst)
tests/mastery7.js Headless blessing rank and Mastery test
tests/pact7.js    Headless Wyrm's Pact test (rules, rewards, sealing, saves)
tests/bodies7.js  Headless solid-bodies test (shoving, wyrm footprint, dash thud, reach, bite, slams, searing scales)
tests/house7.js   Headless solid-house and dragon-fire test
tests/parry7.js   Headless parry test (timing, reflection, no cooldown)
tests/shop7.js    Headless merchant, blessings and armoury gate test
tests/halls7.js   Headless test of the reworked screens: menu, Pit, Codex, merchants, game over, blessings, pause, Forge, saves
```

`theme.css` is kept as a separate reference; the build uses the copy already inlined in `p0_head.html`, so edit both if you change styles.

## Development

```sh
./build.sh                        # rebuild index.html from src/
node tests/sim7.js sword 30000    # headless run: weapon, frame count
node tests/wood7.js sword         # timber scenario checks
node tests/saga7.js sword         # run saves: waystone, resume, carry link
node tests/scroll7.js sword       # save scrolls: file round trip, old codes and links
```

Other suites (`towns7`, `mount7`, `dive7`, `rare7`, `quest7`, `house7`, `build7`, `shop7`, `parry7`, `cast7`, `mastery7`, `pact7`) run the same way; see `CLAUDE.md` for what each covers.

The test drives the game loop with a stubbed canvas and DOM and walks through menu navigation, waves, loot, evolutions and game over. It prints `errors: 0` on success. Valid weapons are `sword`, `greatsword`, `daggers` and `spear`.

## Status

Built iteratively with Claude. The headless test above runs without errors, and the menus have been checked in desktop Chrome and an emulated phone viewport. Gameplay feel, balance and behaviour on real iOS devices have not been fully play-tested.
