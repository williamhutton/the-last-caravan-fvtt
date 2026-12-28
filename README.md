# The Last Caravan for Foundry VTT

An unofficial game system for [Foundry Virtual Tabletop](https://foundryvtt.com) implementing [**The Last Caravan**](https://tedbushman.itch.io/the-last-caravan-a-cars-and-aliens-roleplaying-game), the cars-and-aliens roleplaying game by Ted S. Bushman (Greywild Games), built on a stripped-down Forged in the Dark engine.

- Foundry VTT **v13 – v14**.
- System id: `tlc`.

The code structure is derived from the author's GPL-3.0 [Tribes in the Dark system](https://github.com/wilhutton/tribes-in-the-dark-fvtt), itself derived from the GNU GPL v3 licensed [Blades in the Dark system by GMonline-ua](https://github.com/GMonlineua/blades-in-the-dark-fvtt), and keeps that license (see `LICENSE.md`).

## What is included

### Actors

* **Traveler**
* **Vehicle** 
* **NPC**
* **Faction**
* **Clock**

### Items

Imprint, Special Ability, Item (gear), Vehicle Pro / Con / Mod.

### Automation

- **Gambit roller** (hotbar dice button, sheet header button, or click any gambit): rolls a nuber of d6, reads the highest die (6 success, two 6s critical, 4-5 trouble, 1-3 big trouble; no dots = 2d6 keep lowest). Spends heroism for +1d, adds the Undaunted die, and rolls a passenger's die separately (a 1 means the passenger is hurt).
- **Attacks**: pick a weapon, expend a use, deal its harm on a success, double on a critical, +1 harm per heroism (max 2, spent only on a hit).
- **Clock rolls** (4-5: 1 tick, 6: 2, critical: 3) applied to a traveler clock, the vehicle's Repair / Modification clock (a full Repair clock removes 1 wear), or a Clock actor.
- **Turning Point**: prompted when harm crosses the line; sets Undaunted or Shattered until the phase ends.
- **Enemy resistance** (Tier d6, any 6 shakes off Blinds / Stuns / Frightens / Burning / Bleeding) and **faction clashes** (pools compared by successes, then 6s).
- **Travel Phase**: the five Travel Actions as group rolls for the crew (Lie Low removes noise, Resupply adds supply or fuel, Slow Projects tick clocks with the "everyone failed: 1 tick" rule, Work on a Vehicle, Recover with the Caretaker bonus), the 3-action budget and buying extra actions, passenger dice.
- **Upkeep Phase** in one dialog: noise from the Detour and the Region, fuel burn, Advance (records the Region, drops noise to 0), supply for travelers and passengers, escalating hunger harm, worsening harm, reminders for Great CDs / Built-in Camper / Broken Window.
- **Vehicle inspection**: rolls pros and cons on the book's tables (or 3 cons for a starting vehicle) and adds them to the vehicle.
- **Innocent transformation**: when the Hard Truth Track is full, swaps to the changed imprint and tells the player how many abilities to choose and how many gambit dots to reassign.

### Compendium packs

Imprints (the seven imprints, the changed Innocent, the Good Boi and a blank one), all 50 special abilities, 104 items (starting inventories by imprint, uncommon and rare items, alien and human military gear), vehicle pros / cons / mods, the six major factions, and alien and human military NPCs and alien creatures (with their inventories).

### Lost Highway (optional)

Material from the *Lost Highway* sourcebook is switched off by default. Turn on **Configure Settings → System Settings → Lost Highway content** to get:

- The four alien imprints (**Singer, Survivor, Veil, Verdant**) in the imprint dropdown, with their special abilities, portraits and tokens. Abilities that grant armor or a new heroism trigger (Warsinger, We Do Not Break, Orator) apply them on the sheet.
- A **Calling** line on traveler sheets.
- **Lost Highway: Items**: the 108 items from the inventory tables.
- **Lost Highway: Tables**: roll tables for defining events and philosophies, callings and hearts (chapter 1); each Trail's behaviors and goals, locations, circumstances and discoveries; the Movers and Shakers faction characters; and the 18 inventory tables, whose results link to the items.

While the setting is off, the Lost Highway compendiums are hidden from the sidebar.

### Westward Bound (optional)
The eight imprints from the standalone game *Westward Bound* are switched off by default. Turn on **Configure Settings → System Settings → Westward Bound imprints** to offer **Big Fella, Bounder, Freak, Gizmo, Lapdog, Leader, Snout and Cat** in the imprint dropdown, with their special abilities, portraits and tokens. The imprints are cross-compatible with The Last Caravan. While the setting is off, the Westward Bound compendiums are hidden.

## Building

```
npm install
npm run build        # CSS (sass) and compendium packs
npm run build:css
npm run build:packs  # regenerates packs/_source from packs/_data and compiles the LevelDB packs
```

Pack content lives in `packs/_data/*.mjs`; `scripts/build-packs.mjs` turns it into documents with stable ids.

## Installing for development

Link the repository into Foundry's systems folder, for example on Windows:

```
New-Item -ItemType Junction -Path "$env:LOCALAPPDATA\FoundryVTT\Data\systems\tlc" -Target "<path to this repo>"
```
## Playing

1. Create a **Vehicle**. Use **Inspect → Starting vehicle** to roll its pros and 3 cons. Starting caravans have 2 fuel and 2 supply.
2. Create a **Traveler** per player and choose an imprint from the dropdown. Add 4 gambit dots, mark one special ability, and fill in the rest.
3. Drag travelers onto the vehicle to form the caravan. Run Travel Actions and Upkeep from the vehicle's **The Road** tab.

### Recommended modules

None of these are required. Install them from Foundry's setup screen under **Add-on Modules → Install Module** by searching for the name, then enable them in each world under **Game Settings → Manage Modules**.

- **[Remove the drag ruler of tokens](https://foundryvtt.com/packages/ghorin-no-token-dragruler)** by Ghorin (Foundry v13 – v14). The Last Caravan measures nothing in squares or feet, so Foundry's movement ruler only gets in the way. This module hides the ruler that appears when a token is dragged. Search for "drag ruler", or paste its manifest URL:

  ```
  https://gitlab.com/ghorin/ghorin-no-token-dragruler/-/raw/main/module.json
  ```

- **[Whiteboard Experience](https://foundryvtt.com/packages/whiteboard-experience)** by Roman Kunin (Foundry v11 – v14). A shared whiteboard over the scene, with freehand drawing, shapes, text, pasted images and connector arrows. It suits planning the route, mapping out factions, or sketching a scene on the default paper background. Players can add to the board if their Foundry permissions allow it. The board is saved through the GM's client, so changes made while the GM is offline are not kept.
- **[Sticky Notes](https://foundryvtt.com/packages/stickynotes)** by mrkwnzl. Adds a **Sticky Note** button to the Drawing tools for dropping post-it notes on the scene (Alt+N to create, Alt+E to edit). It is verified on Foundry v13; check that it works in your Foundry version before relying on it.

## Credits and content

The Last Caravan is © Ted S. Bushman/Greywild Games. Imprint and vehicle sheets designed by Carson Wright. Blades in the Dark™ is a trademark of One Seven Design; the Forged in the Dark rules are used under the Creative Commons Attribution 3.0 Unported license. This system is a fan work and is not affiliated with Greywild Games or One Seven Design.

The compendium packs reproduce game text from the rulebook and character sheets (special abilities, item and vehicle tables, faction benefits, NPC statistics). The rulebook and other books as appropriate are required to use this system.

The imprint portraits and tokens in `ui/imprints/` are cropped from the imprint illustrations in the rulebook, *Lost Highway* and *Westward Bound*, the NPC portraits and tokens in `ui/npcs/` from illustrations in the same three books, the faction emblems in `ui/factions/` from *Lost Highway*'s Movers and Shakers Trail, the gear icon `ui/gear/backpack.webp` comes from the imprint sheets, the background `ui/background.webp` is The Last Caravan artwork, the "Game Paused" icon `ui/pause.webp` is the car sketch from page 9 of the rulebook, and the default map `ui/scene-background.webp` is the wrinkled-paper texture from page 31 of the rulebook; all carry the same restriction.

Icons: the default image for travelers, NPCs and imprints without art, `ui/actors/character.svg`, is [Character](https://game-icons.net/1x1/delapouite/character.html) by Delapouite from [game-icons.net](https://game-icons.net), licensed [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/); `ui/actors/character-token.svg` is a recoloured version used for their tokens. The remaining icons are original or carried over from the Tribes in the Dark system.

This system was created with the assistance of Claude combined with manual coding and editing. No art or text presented in the running system was generated with AI.