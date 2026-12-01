# Power Review: why a stronger hero, who can still hurt them, and how other games keep players coming back

Written 2026-12-01 alongside Mastery rounds 1 and 2. Exact values live in `docs/POWER_LEDGER.md`.

## 1. Why make the hero stronger if it makes the game easier?

Raising the hero's power is not the same as making the game easier. **Power is the reward; difficulty is the
gap between that power and the threat.** A game feels good when each choice visibly changes the hero, and stays
interesting when the threat rises to meet it.

Before the Mastery change, most blessings were +5% to +10% steps. Players could not *feel* them, so a choice between
two cards rarely mattered. Big, visible powers do four jobs:

1. **Choices matter.** "Take Assassin's Eye to reach Deathmark next wave" is a plan; "+5% crit" is noise.
2. **Goals pull the player forward.** Pips, the "Rank 4: Deathmark" teaser on each card and the ten-step Forge give
   the player something to chase this run and across many runs.
3. **Builds become identities.** A Blood Tide/Unbreakable tank, a Deathmark/Thunderlord striker and a
   Brotherhood/Legion warlord play differently, so runs feel different.
4. **Power fantasy is part of the genre.** Vampire Survivors, Hades and Diablo all let the player become absurdly
   strong; what stops that becoming boring is what the game does at the frontier (section 4).

The risk is real: if every source of power stacks with no answer, the late game flattens. Section 3 says where that
risk is in Sword & Dragon now.

## 2. Which enemies can still hurt the hero?

Foes gain **+14% health and +8% damage every wave**. Elites have ×2.4 health and ×1.3 damage. Blood-moon champions have
×2.2 health and ×1.8 damage. Dragons grow with the hero's build (`dragonPowerMul()`, +0.12 for each mastery and for a
mastered shield). After any hit the hero has 0.65s of invulnerability, so at most about 1.5 hits land per second.

Damage of a single hit after armour. *Fresh* = no blessings, 150 HP. *Built* = fully mastered, about 420 HP, 49% damage
reduction, Unbreakable cap 42:

| Threat | Wave 5: fresh / built | Wave 15: fresh / built | Wave 25: fresh / built |
|---|---|---|---|
| Grunt | 9 / 5 | 15 / 8 | 20 / 10 |
| Archer arrow | 18 / 9 | 30 / 15 | 41 / 21 |
| Shield-bearer | 32 / 16 | 51 / 26 | 70 / 36 |
| Brute (blood champion ×1.8) | 37 / 19 | 59 / 30 | 82 / 42 |
| Bomber or Volatile elite blast | 45 / 23 | 72 / 37 | 99 / 42 |
| Rare Hunt cleave | 52 / 27 | 84 / 42 | 116 / 42 |
| Dragon bite / breath | 55–64 / 28–33 | 89–102 / 42 | 123–141 / 42 |
| TNT and spikes (cannot be blocked) | 42 / 18 | 68 / 32 | 92 / 48 → 42 |

What this means:

- **A fresh hero dies to a wave-15 dragon in two breaths.** Early and mid waves stay dangerous for anyone who has
  not built well.
- **A fully mastered hero can still die**, but from *attrition*, not one blow: about ten capped hits. That happens when
  surrounded by 12–15 foes, caught in a breath cone, standing in rare pools or dragon fire, near TNT, or after the Blood
  Tide ward has run dry. Every elite affix, especially Vampiric, Volatile and Guarded, slows the hero's killing and
  lengthens the exposure.
- **Dragons stay the main fight**: their health scales with wave *and* build, and they halve Meteor charge while alive.

## 3. Honest assessment: where the design is at risk

- Once Unbreakable is mastered, **foe damage scaling stops mattering after about wave 15**: every heavy hit is capped
  at 10% of max HP. From then on, the only danger is how many hits land, not how hard each one is.
- Healing grows together: Vampiric Edge (10 HP per hit), Blood Tide ward, Crimson Aegis, Heartwood and Phoenix Wind.
  A good player with all of them will rarely fall before wave 30.
- That is fine for a power fantasy, **but the frontier needs a new answer**. Without one, late runs end when the player
  gets bored, not when they are beaten, and that is the moment players stop coming back.

Recommendation: an **opt-in difficulty ladder** (the "Wyrm's Pact", see section 5) that lets a mastered hero choose
harder rules in return for more embers. It keeps the power (the reward) and moves the frontier (the challenge).

## 4. How other games keep players engaged as the hero grows

| Game | Power growth | How the frontier stays dangerous | Lesson for us |
|---|---|---|---|
| **Hades** | Boons with *legendary* and *duo* capstones; the Mirror of Night meta upgrades | **Pact of Punishment ("Heat")**: the player picks harsher rules for better rewards. Bounties pay out only at new Heat levels | Capstones (done: Masteries). Next: player-chosen difficulty with rewards |
| **Vampire Survivors** | Weapon *evolutions*; the player becomes an absurd screen-clearer | A 30-minute run ends with the unbeatable Reaper; curses and limit-break | Let the hero feel godlike, then end the run on the game's terms, not the player's boredom |
| **Slay the Spire** | Card synergies; relics | **Ascension 1–20**: each win unlocks one more stacking handicap | A visible "next level" number is a strong long-term goal |
| **Diablo III / IV** | Paragon levels, legendary powers, set bonuses | Torment / World Tiers and endlessly scaling Greater Rifts / Nightmare Dungeons; seasons reset the ladder | Infinite scaling content plus a leaderboard number to beat |
| **Risk of Rain 2** | Stacking items without limit | Difficulty rises with *time*, not kills, so slow play is punished | A clock is a cheap, fair pressure on an overpowered build |
| **Path of Exile** | Huge passive tree, crafting | Map tiers and atlas progression; harder content drops the best rewards | Best rewards only in the hardest content |
| **World of Warcraft** | Levels, then item level and talents | See section 5 | Old content can be trivial; the *current* frontier must not be |

Engagement techniques Sword & Dragon already uses: daily omen and streak, the Forge (permanent progress), quests,
rare hunts, blood moons, evolutions, the Waystone (pick up where you left off), and now Masteries and Masterworks.

## 5. Does World of Warcraft let the hero kill everything?

**Only old content.** WoW deliberately lets a max-level character flatten earlier zones and old raids (players solo
old raids for transmog and mounts). That moment of "I used to struggle here" is a big part of why progression feels
rewarding.

**Current content never gets that easy**, because of three systems:

1. **Level scaling:** most levelling zones scale enemies to the player's level, so the world stays relevant while
   levelling.
2. **The item-level treadmill:** each new season adds raids and dungeons tuned to the new, higher gear level. Last
   season's best gear becomes the floor.
3. **Mythic+ keystones:** dungeons scale upward without a ceiling, with rotating affixes and a timer, so there is always
   a key level that defeats any player. That number becomes the bragging right.

**Lesson for Sword & Dragon:** make early waves trivial for a mastered hero (they already are: grunts deal 5–10),
keep dragons and rare hunts as real fights, and add an opt-in ladder such as the **Wyrm's Pact**. Each rank adds a
rule (for example: foes +20% health, elites twice as often, dragons breathe twice, the Unbreakable cap rises to 15%,
no Phoenix Wind) and multiplies embers. The highest rank cleared goes on the title screen, like a Mythic+ key.

**Update (2026-12-01): the Wyrm's Pact is built** (`src/p5j_pact.js`, rules in `docs/POWER_LEDGER.md` round 3).
Pact V raises the Unbreakable cap to 15% and Pact VI makes foes hit 20% harder, so damage growth matters again at the
frontier; Pact IX removes the safety nets. The best sealed rank shows on the title screen and in the Hunt Briefing.
