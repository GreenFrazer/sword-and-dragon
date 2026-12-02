# Power Ledger — every blessing, power-up and upgradable stat

This file is a permanent record. **Never delete a column or a past entry**: when values change, add a new
dated column (or section) beside the old one so the history of the hero's power stays readable.

Legend: *v1* = the values as they stood on 2026-12-01 before the Mastery change. *v2* = after it.

---

## 1. Blessings (level-up cards after each wave, `UPGRADES` in `src/p2_logic.js`)

Two cards are offered per wave (an evolution, when ready, takes one place).

| Blessing | Max rank | v1 effect per rank (2026-12-01) | v2 effect per rank | v2 MASTERY (at max rank; rank 5 for Sharpened Steel) |
|---|---|---|---|---|
| ⚔️ Sharpened Steel (`dmg`) | 99 | +10% sword damage, +1 sword tier | +15% sword damage, +1 sword tier | **Kingsblade**: swings finish off ordinary foes left below 15% HP |
| 🌪️ Titan Reach (`cleave`) | 4 | +8% swing range & spin radius | +12% swing range & spin radius | **Colossus**: every swing staggers what it hits (0.3s; not dragons or rares) |
| 🩸 Vampiric Edge (`vamp`) | 5 | +1 HP healed per sword hit | +2 HP healed per sword hit | **Blood Tide**: healing past full HP becomes a blood ward (up to 30% max HP) that soaks hits first |
| ⚡ Storm Blade (`lightning`) | 3 | Chain spark to +1 foe per rank, spark = 30% + 5%/rank of damage | Chain spark to +1 foe per rank, spark = 40% + 10%/rank | **Thunderlord**: every 4th swing calls down a lightning strike |
| 🛡️ Knight Plate (`armor`) | 3 | +20 max HP, heal 20, +6% damage reduction (cap 30%) | +30 max HP, heal 30, +8% damage reduction (cap 35%) | **Unbreakable**: no single blow takes more than 10% of max HP |
| 👢 Windstrider Boots (`swift`) | 3 | +6% move speed, Dash/Spin cooldown ×0.92 | +8% move speed, Dash/Spin cooldown ×0.88 | **Phantom Stride**: Dash makes you untouchable for 0.6s and halves Spin's remaining cooldown |
| 🎯 Assassin's Eye (`crit`) | 4 | +5% crit chance (cap 50%), crits ×2 | +7% crit chance (cap 60%), crits ×2 | **Deathmark**: critical hits deal ×3 instead of ×2 |
| 🤝 Squad Drills (`squad`) | 3 | Companions +10% damage, +12% health | Companions +15% damage, +18% health | **Sworn Brotherhood**: companions regenerate 2% max HP a second and revive twice as fast |
| ☄️ Arcane Surge (`arcane`) | 3 | Meteor charge ×1.15, +2 meteors | Meteor charge ×1.2, +3 meteors | **Skyfall**: Meteor Storm charges by itself (2% a second) and casting it makes you untouchable for 2s |

Dragons still scale with the build (`dragonPowerMul()`); v2 adds +0.12 per mastery so a fully mastered hero
still gets a real dragon fight.

## 2. Evolutions (`EVOS` in `src/p5_gear.js`) — unchanged in v2

| Evolution | Requirement (v1) | Effect (v1) |
|---|---|---|
| 🌩️ Tempest | Storm Blade 3 + Assassin's Eye 2 | Crits call a lightning strike (110% damage, area) |
| 🩸 Crimson Aegis | Vampiric Edge 3 + Knight Plate 2 | Kills heal 6% max HP and give a 1.5s 50% damage-reduction barrier |
| 🌍 Worldsplitter | Titan Reach 2 + Sharpened Steel 3 | Every 3rd swing fires a piercing shockwave (130% damage) |
| ☄️ Starfall | Arcane Surge 2 + Windstrider 1 | Meteor Storm doubles meteors, charges ×1.5 |
| ⚜️ Legion | Squad Drills 2 + a companion | Companions +50% damage, rise once per wave |

## 3. Brews & charms (merchant, one per visit, 1 or 2 waves, `BUFFS`)

| Brew | v1 effect (2026-12-01) | v1 price | v2 effect | v2 price |
|---|---|---|---|---|
| 🍺 Berserker Brew | +12% damage | 60 + 8/wave | +20% damage | unchanged |
| 💨 Fleetfoot Tonic | +10% move speed | 40 + 6/wave | +15% move speed | unchanged |
| 🛡️ Ironhide Salve | −10% damage taken | 55 + 7/wave | −15% damage taken | unchanged |
| 🍀 Lucky Charm | +25% gold from kills | 35 + 5/wave | +40% gold from kills | unchanged |
| 🎯 Hunter's Mark | +7% crit chance | 50 + 7/wave | +10% crit chance | unchanged |

## 4. Shield power-ups (merchant shield section, one per visit, 2 waves) — unchanged in v2

| Power-up | v1 effect | v1 price |
|---|---|---|
| 🔰 Warding Rune | +15% block chance | 45 + 6/wave |
| 🧱 Bulwark Oil | Blocks stop the whole hit | 55 + 7/wave |
| 📌 Spiked Rim | Blocks strike back for 80% damage | 50 + 6/wave |
| ☀️ Sunward Aegis | Block from every side | 55 + 7/wave |
| 🪞 Mirror Polish | Blocked shots fly back (130% damage) | 50 + 6/wave |
| 💚 Mending Boss | Each block heals 4% max HP | 50 + 6/wave |
| 💥 Quaking Bash | Dash hit sends a stunning shockwave | 45 + 6/wave |

## 5. Shield / vambraces tempering (`p5e_shield.js`) — unchanged in v2

Levels 1..5 (`SHIELD_MAX`), block chance = 6% + 6% per level (×0.85 for vambraces), cap 55% with buffs.
Temper cost = 90 + 70 × level + 6 × wave. Names: Oak Buckler → Iron Kite → Steel Heater → Knight's Bulwark → Dragonscale Aegis.

## 6. The Forge (embers, permanent, `FORGE`) — unchanged in v2

| Forge | Max | v1 effect per level | v1 cost |
|---|---|---|---|
| Vitality | 5 | +12 starting max HP | 40 + 30 × level |
| Might | 5 | +5% damage | 50 + 35 × level |
| Fortune | 5 | +10% gold | 40 + 30 × level |
| Second Wind | 1 | Rise once per run at 40% HP | 150 |

## 7. Provisions (embers, one hunt, `PROVS`) — unchanged in v2

Bundle of Logs (6 logs, 60) · War Chest (150 gold, 90) · Berserker's Flask (Berserker Brew 2 waves, 70) · Sworn Sellsword (3 waves, 120).

## 8. Gear affixes (`AFFIX`, base values before wave/rarity scaling) — unchanged in v2

Weapon: Damage 8%, Crit 5%, Attack Speed 7%, Life on Hit 1.5. Armour: Max Health 18, Damage Reduction 4% (gear cap 20%),
Move Speed 5%, HP/sec 0.8. Trinket: Cooldown Reduction 6% (gear cap 25%), Gold Find 10%, Meteor Charge 12%, Loot Luck 8%.
Legendaries: Executioner (+50% vs foes under 30% HP), Phoenix Heart (rise once per wave at 50% HP), Hourglass (Dash slows time).

## 9. Hero base stats (`newPlayer()`) — unchanged in v2

150 HP, speed 245, damage 28 × weapon, range 92, attack rate 0.48s, crit 10%, Dash cooldown 2.2s, Spin cooldown 3.4s.
Damage reduction floor: a hit always does at least 15% of its value and at least 4 HP.

---

# Round 2 (v3, 2026-12-01): shield, Forge and every other area

Everything above is kept as it was. The tables below show the v2 value (what the game had after round 1)
beside the v3 value (now). Sections marked "unchanged in v2" above are the v2 values here.

## 10. Shield / vambraces (v3)

| Item | v2 | v3 |
|---|---|---|
| Block chance | 6% + 6% per level (L5 = 36%) | 8% + 7% per level (L5 = 43%) |
| Block cap with buffs | 55% | 65% |
| **Shield MASTERY (level 5)** | none | **Retribution** (shield) / **Blade Storm** (vambraces): every 4th block blasts foes within 150 for 150% damage and staggers them 0.9s (not dragons/rares) |
| Dragons vs a mastered shield | — | `dragonPowerMul()` +0.12 |

## 11. Shield power-ups (v3)

| Power-up | v2 | v3 |
|---|---|---|
| 🔰 Warding Rune | +15% block chance | +20% block chance |
| 📌 Spiked Rim | strikes back for 80% | strikes back for 120% |
| 🪞 Mirror Polish | reflected shot 130% damage | reflected shot 160% damage |
| 💚 Mending Boss | heals 4% max HP per block | heals 6% max HP per block |
| 🧱 Bulwark Oil, ☀️ Sunward Aegis, 💥 Quaking Bash | as v2 | unchanged |

## 12. The Forge (v3)

| Forge | v2 | v3 | v3 MASTERWORK (at max) |
|---|---|---|---|
| Vitality | max 5, +12 HP a level | max 10, +15 HP a level (levels 6–10 cost +40/level extra) | **Heartwood**: with no foe within 280, regain 1.5% max HP a second |
| Might | max 5, +5% damage | max 10, +6% damage (6–10 cost +45/level extra) | **Forgemaster's Edge**: every new hunt starts with Sharpened Steel II |
| Fortune | max 5, +10% gold | max 10, +10% gold (6–10 cost +40/level extra) | **Golden Touch**: every elite drops treasure (better loot) |
| Second Wind | max 1: rise once at 40% | max 2 (level 2 costs 400) | **Phoenix Wind**: rise at 70% and blast foes away |

Existing saves keep their levels; the new levels are simply open to buy.

## 13. Provisions (v3)

| Provision | v2 | v3 |
|---|---|---|
| 🪵 Bundle of Logs | 6 logs | 8 logs |
| 💰 War Chest | 150 gold | 200 gold |
| 🍺 Berserker's Flask | Brew for 2 waves | Brew for 3 waves |
| ⚔️ Sworn Sellsword | 3 waves | 4 waves |

Costs unchanged (60 / 90 / 70 / 120).

## 14. Gear (v3)

| Item | v2 | v3 |
|---|---|---|
| Affix base values | Dmg 8%, Crit 5%, AtkSpd 7%, Life on Hit 1.5, HP 18, DR 4%, Speed 5%, Regen 0.8, CDR 6%, Gold 10%, Meteor 12%, Luck 8% | all ×1.25: Dmg 10%, Crit 6.25%, AtkSpd 8.75%, Life on Hit 1.9, HP 22.5, DR 5%, Speed 6.25%, Regen 1.0, CDR 7.5%, Gold 12.5%, Meteor 15%, Luck 10% |
| Gear caps | DR 20%, CDR 25% | DR 25%, CDR 30% |
| Executioner | +50% below 30% HP | +80% below 35% HP |
| Phoenix Heart | rise at 50%, 2s invulnerable | rise at 70%, 2.5s invulnerable, blast throws back and staggers foes (120% damage) |
| Hourglass | Dash slows time 1.2s | Dash slows time 2s |

## 15. Evolutions (v3)

| Evolution | v2 | v3 |
|---|---|---|
| 🌩️ Tempest | strike 110% damage | strike 150% damage |
| 🩸 Crimson Aegis | kill heals 6%, barrier 1.5s | kill heals 8%, barrier 2.5s |
| 🌍 Worldsplitter | shockwave 130% | shockwave 170% |
| ☄️ Starfall | meteors ×2, charge ×1.5 | meteors ×2, charge ×1.75 |
| ⚜️ Legion | companions +50% damage | companions +75% damage |

## 16. Not changed in v3 (and why)

- **Hero base stats** and **brews**: brews were raised in v2; base stats are the floor every build starts from.
- **Enemy damage and health**: unchanged. Foes still scale +14% HP and +8% damage a wave, elites ×2.4 HP / ×1.3 damage,
  blood-moon champions ×2.2 / ×1.8, and dragons grow with the build. See `docs/POWER_REVIEW.md`.

---

# Round 3 (2026-12-01): the Wyrm's Pact

Hero power is unchanged from v3. The Pact is opt-in: Pact 0 (the default) plays exactly as v3.
Each rank keeps every rule below it. Embers earned are multiplied by 1 + 0.15 × rank (Pact X = ×2.5, which
stacks with the daily omen). A rank is sealed by reaching wave 10 under it; sealing pays a one-off bounty of
40 + 30 × rank embers and opens the next rank.

| Rank | Rule | Embers |
|---|---|---|
| I | Hardened Hides: foes +20% health | ×1.15 |
| II | Swarming Dark: +25% foes on waves without a dragon, +1 foe alive at a time | ×1.30 |
| III | Champions Rise: elite chance ×2 | ×1.45 |
| IV | Wyrm's Fury: dragons +30% health, +20% damage | ×1.60 |
| V | Cracked Aegis: Unbreakable cap 10% → 15% of max HP, blood ward cap 30% → 20% | ×1.75 |
| VI | Keen Blades: foes +20% damage | ×1.90 |
| VII | Scarce Mercy: all healing −25% | ×2.05 |
| VIII | Relentless: foes +15% move speed | ×2.20 |
| IX | No Second Chances: Phoenix Heart and Second Wind do not raise you | ×2.35 |
| X | The Hunt Is On: a Rare Hunt on every wave without a dragon (from wave 2) | ×2.50 |

## 17. Guard your back (v4, 2026-12-02) — auto-swing arc and blows from behind

Why: the auto-swing hit every foe in a full circle round the hero, with knockback, every 0.48s, although the
crescent drawn was a frontal arc. A planted hero locked melee foes out: in a headless test of a planted hero
(waves 4+, 11 blessings, 6 seeds) melee foes dealt only ~25% of the damage taken; arrows dealt the rest.

| Stat | v1–v3 | v4 |
|---|---|---|
| Longsword swing coverage | 360° (`cone: 0`) | ±1.35 rad (~155° arc) ahead, plus the foe's own width (`arc`) |
| Greatsword swing coverage | 360° | ±1.75 rad (~200°) |
| Twin Daggers swing coverage | 360° | ±1.15 rad (~130°) |
| Spear | `cone` 0.5 (+0.25) | unchanged |
| Foe touching the hero (< 26px) | hit | always hit, whatever the side |
| Damage from behind (beyond ±2.0 rad of facing; not unblockable hits, not while mounted or spinning) | ×1.0 | ×1.25 (`BACKSTAB_MUL`) |
| Spin, Dash, Cast, Meteor, Storm Blade sparks, companions | — | unchanged (Spin is now the all-round answer) |

Result in the same test: melee share of damage taken rose to ~44%.

## 18. Dread (v5, 2026-12-02) — threat that grows with the hero (`src/p8e_dread.js`)

Why: foe health grew on a fixed line (`1 + 0.14 × (wave − 1)`) while the hero's damage multiplied. In a headless
test (bot that moves at its foes and fires every move, started at wave 4 with 7 blessings, 3 seeds, before Dread)
the hero's sustained damage against the foe-health curve rose from ~1.3× at wave 4 to 6–12× by wave 23, and
8 of 33 waves from 14 to 24 cost under 12% of max HP (several cost nothing).

After each cleared wave Dread moves by how hard the wave pushed the hero:

| Wave result | Change |
|---|---|
| Fell below 20% HP | −2 |
| Fell below 40% HP, or lost over 80% of max HP in total | −1 |
| Lost under 12% of max HP (from wave 3) | +2 |
| Lost under 30% of max HP (from wave 3) | +1 |
| Otherwise | 0 |

| Per Dread level | first tuning (not shipped) | v5 (shipped) |
|---|---|---|
| Ordinary foe health | +16% (linear) | ×1.12 (compounding; XVI = ×6.1) |
| Ordinary foe damage | +9% (linear) | ×1.07 (XVI = ×2.95) |
| Dragon health / damage | +10% / +5% | ×1.07 / ×1.04 |
| Extra elite chance | +2.5% | +2.5% (max 40%) |
| Foes at once | +1 per 3 levels | +1 per 3 levels |
| Gold | +5% | +5% |
| Embers | +4 per level per cleared wave | +4 per level per cleared wave |
| Cap | XII | XVI, and never above 0.6 × wave (wave 5: III, wave 10: VI) |

The first tuning was measured and rejected: one seed reached the cap (XII) by wave 21 and still had waves
22 and 23 at 0 damage taken (damage ratio 5–7× the curve against a ×2.9 health cap).

The ceiling was added after a v5 seed climbed to Dread IV by wave 5 and then fell to the wave 6 dragon that the
old build survived.
