import * as models from "./data/_module.mjs";
import { TlcActor, TlcItem } from "./documents/_module.mjs";

import { TlcTravelerSheet } from "./sheets/traveler-sheet.mjs";
import { TlcVehicleSheet } from "./sheets/vehicle-sheet.mjs";
import { TlcNpcSheet, TlcFactionSheet, TlcClockSheet } from "./sheets/other-sheets.mjs";
import { TlcItemSheet } from "./sheets/item-sheet.mjs";

import TlcRollerApp from "./applications/roll.mjs";
import TlcGamePause from "./applications/game-pause.mjs";
import { travelAction } from "./applications/travel.mjs";
import { upkeep } from "./applications/upkeep.mjs";
import { preloadHandlebarsTemplates } from "./helpers/templates.mjs";
import { registerHandlebarsHelpers } from "./helpers/handlebars-helpers.mjs";
import { TLC } from "./helpers/config.mjs";
import { registerContentSettings, hideDisabledPacks } from "./helpers/content.mjs";
import { registerSceneSettings, defaultSceneBackground, createStartingScene, onSceneCreated } from "./helpers/scene.mjs";
Hooks.once("init", async function () {
  console.log("The Last Caravan | Initializing system");

  game.tlc = {
    TlcActor,
    TlcItem,
    TlcRollerApp,
    roll: (options = {}) => new TlcRollerApp(options).render(true),
    travelAction,
    upkeep,
  };

  CONFIG.TLC = TLC;
  CONFIG.ui.pause = TlcGamePause;
  CONFIG.Token.movement.defaultSpeed = 1000;
  registerContentSettings();
  registerSceneSettings();

  CONFIG.Actor.documentClass = TlcActor;
  CONFIG.Actor.dataModels = {
    traveler: models.TravelerData,
    vehicle: models.VehicleData,
    npc: models.NpcData,
    faction: models.FactionData,
    clock: models.ClockData,
  };
  CONFIG.Actor.trackableAttributes = {
    traveler: { bar: ["harm", "heroism"], value: [] },
    vehicle: { bar: ["wear", "fuel", "supply", "noise"], value: [] },
    npc: { bar: ["health"], value: ["armor", "tier"] },
    clock: { bar: ["progress"], value: [] },
  };

  CONFIG.Item.documentClass = TlcItem;
  CONFIG.Item.dataModels = {
    imprint: models.ImprintData,
    ability: models.AbilityData,
    gear: models.GearData,
    feature: models.FeatureData,
  };

  const Actors = foundry.documents.collections.Actors;
  const Items = foundry.documents.collections.Items;

  Actors.unregisterSheet("core", foundry.appv1.sheets.ActorSheet);
  Actors.registerSheet("tlc", TlcTravelerSheet, { types: ["traveler"], makeDefault: true, label: "TLC.Sheet.Traveler" });
  Actors.registerSheet("tlc", TlcVehicleSheet, { types: ["vehicle"], makeDefault: true, label: "TLC.Sheet.Vehicle" });
  Actors.registerSheet("tlc", TlcNpcSheet, { types: ["npc"], makeDefault: true, label: "TLC.Sheet.Npc" });
  Actors.registerSheet("tlc", TlcFactionSheet, { types: ["faction"], makeDefault: true, label: "TLC.Sheet.Faction" });
  Actors.registerSheet("tlc", TlcClockSheet, { types: ["clock"], makeDefault: true, label: "TLC.Sheet.Clock" });

  Items.unregisterSheet("core", foundry.appv1.sheets.ItemSheet);
  Items.registerSheet("tlc", TlcItemSheet, { makeDefault: true, label: "TLC.Sheet.Item" });

  registerHandlebarsHelpers();
  return preloadHandlebarsTemplates();
});

Hooks.on("preCreateChatMessage", (message) => {
  const actor = message.speaker?.actor ? game.actors.get(message.speaker.actor) : null;
  const src = actor?.img ?? game.user.avatar;
  if (src) message.updateSource({ flags: { tlc: { portrait: src } } });
});

Hooks.on("renderChatMessageHTML", (message, html) => {
  const src = message.flags?.tlc?.portrait;
  if (!src) return;
  const header = html.querySelector(".message-header");
  if (!header || header.querySelector(".tlc-portrait")) return;
  const img = document.createElement("img");
  img.src = src;
  img.width = 36;
  img.height = 36;
  img.classList.add("tlc-portrait");
  header.prepend(img);
});

Hooks.on("preCreateScene", (scene, data, options, userId) => {
  if (userId === game.user.id) defaultSceneBackground(scene, data);
});
Hooks.once("ready", createStartingScene);
Hooks.on("createScene", onSceneCreated);

Hooks.on("renderCompendiumDirectory", hideDisabledPacks);

Hooks.on("renderActorDirectory", (app, html) => {
  const root = html instanceof HTMLElement ? html : html[0];
  for (const li of root.querySelectorAll("li.directory-item[data-entry-id]")) {
    if (game.actors.get(li.dataset.entryId)?.type === "clock") li.classList.add("tlc-clock-entry");
  }
});

Hooks.on("renderHotbar", (app, html) => {
  const root = html instanceof HTMLElement ? html : html[0];
  if (root.querySelector(".tlc-roller")) return;
  const button = document.createElement("div");
  button.classList.add("tlc-roller");
  button.innerHTML = `
    <a class="tlc-roller-btn" data-tooltip="${game.i18n.localize("TLC.Roll.Title")}">
      <img class="tlc-roller-icon" src="systems/tlc/ui/dice-white.svg" alt="Roll dice">
    </a>`;
  button.querySelector("a").addEventListener("click", () => new TlcRollerApp().render(true));
  root.prepend(button);
});
