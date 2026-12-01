# CLAUDE.md — Sword & Dragon

Single-file, zero-dependency HTML5 canvas action RPG. Read `README.md` for features, controls and layout. This file covers what you need to change the code safely.

## Golden rules

- **Edit `src/`, never `index.html` directly.** `index.html` is generated: run `./build.sh` after every change and commit both `src/` and `index.html`.
- **The game must stay one self-contained file.** No libraries, no build tooling, no image/audio files, no network requests. Graphics are canvas-drawn, audio is Web Audio synthesis.
- **Keep it mobile friendly.** It is played on iPhone (Home Screen web app and file viewers). Every action needs a touch route (no keyboard-only features), and scrollable modals need `touch-action: pan-y`.
- **UK spelling** in text and comments.
- Don't claim something works without running it. See Testing.

## Build order matters

`build.sh` concatenates the parts in this order into one `<script>`:

`p0_head.html` (HTML + CSS + markup, ends with `<script>`) → `p1_core.js` → `p2_logic.js` → `p2b_village.js` → `p3_sim.js` → `p4_render.js` → `p5_gear.js` → `p5b_mount.js` → `p5c_rare.js` → `p5d_quest.js` → `p5e_shield.js` → `p5f_build.js` → `p6_fx.js` → `p6b_ambience.js` → `p6c_canopy.js` → `p6d_terrain.js` → `p8a_titlebg.js` → `p8b_menu.js` → `p8c_saga.js` → `p8d_scroll.js` → `p7_start.js` (last: starts the game).

Consequences:
- All parts share one global scope. A later `function` declaration overrides an earlier one (for example `showTitle` and `renderTitleMenu` in `p8b_menu.js` replace the ones in `p5_gear.js`).
- `let`/`const` are not usable before their line runs. Anything touched during start-up before its declaration needs `var` (see `fxDirty`, `storageOK` in `p1_core.js`). The game only starts in `p7_start.js`, after everything is defined.
- `theme.css` is a reference copy; the build uses the CSS already inlined in `p0_head.html` (marked `/* @@THEME */`). Change both, or paste `theme.css` over that block.

## Architecture in brief

- **State:** global `state` is one of `title | play | upgrade | gameover | paused`. `resetGame()` starts a run; `startWave(w)` builds each wave (village on `w % 3 === 2`, boss on `w % 3 === 0`, biome = `floor((w-1)/3) % 4`).
- **Loop:** `update(now)` in `p3_sim.js` runs `stepSimulation(dt)`, then `render()` and `updateHUD()`. On the title screen it runs `tbDraw()` (animated backdrop) instead.
- **Damage:** `damageEnemy()`, `killEnemy()`, `damagePlayer()` in `p2_logic.js`. Iterate enemies with `forEachEnemy()` (it snapshots the list); killing a dragon clears `projectiles` and kills the rest, so loops must tolerate arrays changing under them.
- **Player stats:** base values live on `player`; gear bonuses come from `player.g` via helpers (`atkDmg()`, `critCh()`, `vampAmt()`, `cdrMul()`, `goldMul()`) in `p5_gear.js`. Use these instead of reading `player.damage` directly.
- **Persistence:** `meta` (embers, Forge levels, unlocked weapons) and `bestWave` use `localStorage` inside `try/catch`. Some viewers block it, so there is a copy/paste save code (`metaCode()` / `loadCode()` in `p8b_menu.js`, also shown on the game-over screen).
- **Timber:** trees carry `hp/fell/regrow/grow/shake`; always test `treeAlive(t)` before using a tree (collision, shadows, minimap). Wood piles are `pickups` of type `'wood'` (`n` logs, `claim` set when a villager targets one). `wood` is a run stock (cap `WOOD_MAX`), reset in `resetGame()`. Villager hauling is `updateVillagers()` in `p2b_village.js`. Normal swings call `checkPropsInRadius(..., true)` so they don't chop trees by accident.
- **Towns:** `village` is one aggregate object: `towns[]` (each `{x, y, idx, lost, houses, villagers}`), plus flat `houses[]` and `villagers[]` of all towns, so most code just iterates those. Houses carry `town` (index), villagers carry `t` (their town object), enemies carry `raid` (town index, set in `spawnEnemy`). `makeVillage()` builds one town on wave 2 and two from wave 5 (`townSites()`); the queue is enlarged and `maxAlive()` raised for two towns. Use `village.towns`, not `village.x/y`, for positions.
- **Solid houses:** `pushOutOfHouses(ent, radius, dt)` in `p3_sim.js` keeps anything on foot out of a live house's ground footprint (`HOUSE_HW`, `HOUSE_TOP`, `HOUSE_BOT`); rubble is passable. Pass `dt` for AI so it slides round walls and corners (direction kept in `ent.hsl*`). Call it for any new walker.
- **Camp:** on non-village waves `makeCamp()` (p2b_village.js) sets `camp = {x, y, workers[]}`; `updateCamp()` runs the workers (flee, fetch piles older than 6s, deposit into `campStock`). `campStock` persists for the run and is handed over by `deliverCampStock()`. Villagers and camp workers share `drawVillager()` and the `v.scared` flag.
- **Warhorse:** `p5b_mount.js`. `stepMount()` runs before player movement; `player.mount` disables auto-attacks and chopping and scales speed via `mountSpeedMul()`. Contact at a gallop calls `cavalryCharge()`; `damagePlayer()` dismounts (`dismount('dazed')`) and spin dismounts too. Stopping beside a live tree for `REIN_T` calls `dismount('tree')`; each chop sets `player.axeT = AXE_HOLD`, which blocks the summon so the hero stays on foot in a grove. Draw the player through `drawRider()`, which handles both mounted and on-foot. `steeds` are riderless horses running off.
- **Rare Hunts:** `p5c_rare.js`. `queueRare(w)` (in `startWave`) may add a `'rare'` to the queue; `spawnEnemy` builds it with `makeRare()` (`e.rare`, `e.name`). AI is `updateRare()`: one `e.cast` at a time (`pools`/`slam`/`cleave`), rally at 50%, `rareFlee()` at 25% then `rareEscape()` at the edge. During the slam leap `e.flying` is true (untouchable). `rarePools` tick in `stepRare()`; `rareSlain()` is called from `killEnemy()`; `rareKills` feeds `runEmbers()`. The nameplate reuses `#boss-hud` with class `rare`.
- **Quests:** `p5d_quest.js`. `spawnHerald(w)` runs at the end of `startWave` and picks from `QUESTS` (each has `ok()` for the wave and `need(w)`). `herald.st` goes `offer → active → done → thanks`; `stepQuest()` handles walk-up accept/turn-in. Progress comes from `questEvent(kind, arg)` hooks in `killEnemy`, `damagePlayer` (`'hurt'`), shield breaks, `fellTree`, `destroyProp`, `cavalryCharge`. `questWaveEnd()` (wave clear) pays a done quest or fails an active one. The `!`/`?` marker is drawn after lighting by `drawHeraldGlyph()`. Tracker is `#quest-hud`; `updateQuestHud()` shifts it below the boss/rare nameplate when they overlap and pushes `#party` down.
- **Hero's shield & combos:** `p5e_shield.js`. `player.shieldLvl` (1..`SHIELD_MAX`, tempered at the merchant) gives `blockChance()` against frontal hits; `damagePlayer(amount, x, y, unblockable)` calls `shieldBlock()` unless `unblockable` (spikes, TNT). Dash runs `shieldBash()` each frame. Temporary shield power-ups are `BUFFS` with `shield: true` (`ward`, `bulwark`, `spiked`), sold one per visit in their own section, never among brews. Combos: `noteMove(id)` records the last action, `comboReady(prev, id)` checks the `COMBO_WINDOW`; Dash→Spin = Whirlwind Rush, Spin→Cast = Arcane Fan, Cast→Meteor = Starcall. `COMBOS`/`movesHtml()` feed the Chronicle and pause screen.
- **Barricades & campfires:** `p5f_build.js`. WALL (`buildWall()`, B, `#btn-wall`) spends `WALL_COST` logs on a palisade across the hero's facing; FIRE (`buildFire()`, C, `#btn-fire`) spends `FIRE_COST` on a campfire. Both live in `walls[]`/`fires[]`, cleared by `clearBuilds()` in `startWave`. `stepBuild(dt)` runs after the house push: `pushOutOfWalls()` blocks foes (they slide to an end and hack at it via `e.wallTouch`), dragons and rares smash walls, dragon breath burns them, `wallBlocksShot()` stops enemy projectiles, `blastWalls()` is called by TNT and bombers. Fires heal (`FIRE_HEAL`), light the dark, push ordinary foes out to `fireScareR()` (brutes/elites only slightly; dragons/rares not at all), burn foes within `FIRE_BURN` and light nearby TNT. Watchtowers (`buildTower()`, T, `#btn-tower`, shown only when `towerTown()` finds a standing town without one within `TOWER_NEAR`) cost `TOWER_COST`; `stepTowers()` (called from `stepBuild`) fires soft friendly arrows at the nearest foe within `TOWER_RANGE`, keeps everyone out of its footprint (`pushOutOfTower`), lets foes hack at it, and takes `blastWalls()` and dragon-breath damage; it falls with its town.
- **Wind & canopies:** `p6c_canopy.js`. `windAt(x, y)` is one wind field (a breeze plus `gusts[]` fronts that roll across the map, reset per wave); `stepWind(dt)` (from `updateFx`) moves gusts, sheds `leaves[]` (snow off pines, ash off dead trees) and eases each tree's see-through `t.xr` when the hero or a foe is behind its crown. `drawGrass()` and `drawTreeBody()` live here: trees are painterly sprites baked once per biome by `canopySet()` (`CANOPY_V` variants, chosen by `t.look`) and lean by shearing about the trunk base. `drawLeaves(grounded)` is called before and after the depth-sorted world.
- **Terrain:** `p6d_terrain.js` owns `buildGround()` (called from `startWave` when the biome changes; `generateEnvironment()` runs first so trees are known). It bakes, in order: `bakeLand()` (value-noise height field hill-shaded from the top left plus a moisture field, per-biome ramps in `TERRAIN`, computed at 1/4 size and upscaled), `bakeBrush()`, `bakeRoads()` (curves in `ROADS()`: verge, ruts, pebbles, grass at the edges), `bakeDetail()` (flowers and fairy rings, autumn leaf litter under trees, snow drifts/ice/tracks, basalt cracks and lava seams in `tSeams`, which also place `lavaLights`), `bakeRocks()`, `bakePonds()`, then `bakeBorder()` (hedge and edge shading). Colour helpers `cRgb/cShade/cMix/cRng` live in `p6c_canopy.js`.
- **Run saves (the Waystone):** `p8c_saga.js`. `inscribeSaga(w)` snapshots the run (hero primitives plus `upg`/`evo`, gear, companions, gold, buffs, omen) to `localStorage['swordDragonSaga']` when the merchant opens (as wave `w+1`) and again in `closeMerchant()`. `resumeSaga(s)` runs `resetGame()` then lays the saga over it and calls `startWave(s.w)`. Each run has a `runId`; death clears only this run's saga (`sagaRunOver()`), so a new run never wipes an older saga before its own first waystone. `runPaid` carries embers already paid (quitting cashes out) so `runEmbers()` never pays a resumed run twice. The title gains a `cont` menu entry via `syncSagaMenu()`; `#run=CODE` links (`sagaLink`/`importSagaFromHash`) carry a saga to another device. If you add run state that should survive a resume, add it to `sagaSnapshot()` and `resumeSaga()`.
- **Save scrolls:** `p8d_scroll.js`. One file for everything: `scrollBundle()` is `{game, v:2, t, code: metaCode(), saga: sagaCode()}`. `exportScroll(msg)` shares it as a file on touch devices (`.json`, then `.txt` for Chrome on Android) and otherwise downloads it. `readScroll(text)` accepts a scroll file, an `SD2:` code, an old meta code, a saga code or any `#save=`/`#run=`/`#scroll=` link, and returns `{code, saga}` or `null`; `applyScroll()` confirms before replacing progress. The title's `saves` menu entry is added and rendered here (wrapping `renderMenu`). `guardStorage()` asks `navigator.storage.persist()` after the first tap. New persistent progress belongs in `metaCode()`/`loadCode()` so scrolls carry it.
- **Provisions (ember sink):** `PROVS` in `p8b_menu.js`, listed under the Forge (rows share `.tm-f`, indices after `FORGE`, dispatched by `forgeAct()`). `buyProv()` sets `meta.prov[id]`; `applyProvisions()` runs in `startGame()`/`restartGame()` only (not `resumeSaga`), grants them and clears `meta.prov`. `loadCode()` whitelists `meta.prov`.
- **Menu:** title UI is `p8b_menu.js` (`renderMenu`, `menuKey`, `beginRun`); backdrop is `p8a_titlebg.js`. HTML ids used by code include `title-modal`, `menu-list`, `menu-panel`, `start-btn`, `forge-btn`, `go-code`; keep them if you edit markup.

## Testing

```sh
./build.sh
node tests/sim7.js sword 30000      # also: greatsword, daggers, spear
node tests/wood7.js sword           # timber scenario (prints 'wood: all checks passed')
node tests/towns7.js sword          # two-town layout, raids and wave length (about 90s)
node tests/rare7.js sword           # rare hunt: abilities, pools, rally, flee, hoard (prints 'rare: all checks passed')
node tests/quest7.js sword          # quests: every bounty, turn-in, courier, failure (prints 'quest: all checks passed')
node tests/mount7.js sword          # warhorse: summon, gallop, charge, dazed, tree dismount (prints 'mount: all checks passed')
node tests/dive7.js sword           # dragon dive: marks the hero's spot at take-off, stays put, dodge or be hit (prints 'dive: all checks passed')
node tests/saga7.js sword           # run saves: waystone, rest, resume, link to another device, death (prints 'saga: all checks passed')
node tests/scroll7.js sword         # save scrolls: file round trip, confirm, old codes and links, junk refused (prints 'scroll: all checks passed')
node tests/house7.js sword          # solid houses and dragon fire: blocked, walk round, enemy pathing, burning ground (prints 'house: all checks passed')
node tests/build7.js sword          # barricades, campfires and watchtowers: cost, blocking, hacking, arrows, TNT, dragons, healing, fear, burning (prints 'build: all checks passed')
node tests/shop7.js sword           # merchant, two-card blessings and armoury unlock gates (prints 'shop: all checks passed')
```

`tests/sim7.js` runs the built `index.html` headlessly in a Node `vm` with a stubbed canvas and DOM. It navigates the menu, plays through waves (loot, elites, evolutions, bosses) and forces game over. Success prints `errors: 0`. Runs are random, so run a couple of weapons after risky changes; a crash prints `ERR frame N` with a stack.

Limits of the test: it does not render pixels or check feel, layout or touch input. For UI work, load `index.html` in a real browser (Playwright with Chrome works) and take screenshots at desktop (about 1440×860) and phone (about 390×780, touch) sizes.

Test-harness gotchas: the stub allows only one pending `requestAnimationFrame`, so don't add a second rAF loop (drive extra animation from `update`); new canvas element ids must be added to `canvasIds` in the test; guard browser-only globals (`navigator`, `btoa`) with `typeof` checks.

## Hosting

Served as a static site (GitHub Pages from `main`, root). `manifest.webmanifest`, `sw.js` (network-first offline cache) and `icons/` make it installable on iOS via Share → Add to Home Screen. If you add files the game needs offline, add them to `FILES` in `sw.js` and bump `CACHE`.
