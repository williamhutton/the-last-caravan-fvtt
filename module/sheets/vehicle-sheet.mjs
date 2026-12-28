import { TlcActorSheet } from "./actor-sheet.mjs";
import { travelAction, buyExtraAction } from "../applications/travel.mjs";
import { upkeep } from "../applications/upkeep.mjs";

const loc = (k) => game.i18n.localize(k);

export class TlcVehicleSheet extends TlcActorSheet {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["tlc", "sheet", "actor", "vehicle"],
      width: 820,
      height: 820,
    });
  }

  static ARRAY_FIELDS = ["passengers", "factions", "regions"];

  async getData() {
    const context = await super.getData();
    const sys = this.actor.system;
    const cfg = CONFIG.TLC;

    context.frames = Object.entries(cfg.frames).map(([key, f]) => ({
      key,
      label: loc(f.label),
      stats: game.i18n.format("TLC.Vehicle.FrameStats", { seats: f.seats, storage: f.storage, wear: f.wear, fuel: f.fuelBurn }),
      selected: key === sys.frame,
    }));
    context.frameLabel = loc(sys.frameData.label);

    const features = { pro: [], major: [], minor: [], mod: [] };
    const storage = [];
    for (const item of context.items) {
      if (item.type === "feature") (features[item.system.kind] ?? features.pro).push(item);
      else if (item.type === "gear") storage.push(item);
    }
    context.features = features;
    context.cons = [...features.major, ...features.minor];
    context.storageItems = storage;

    context.crew = sys.crew.map((c, index) => {
      const actor = game.actors.get(c.id);
      return {
        ...c,
        index,
        img: actor?.img,
        harm: actor ? `${actor.system.harm.value}/${actor.system.harm.max}` : "",
        heroism: actor ? `${actor.system.heroism.value}/${actor.system.heroism.max}` : "",
        status: actor?.system.status ? loc(cfg.status[actor.system.status]) : "",
        worsening: actor?.system.harm.worsening,
        missing: !actor,
      };
    });
    context.passengers = sys.passengers.map((p, index) => ({ ...p, index }));
    context.factions = sys.factions.map((f, index) => ({
      ...f,
      index,
      rapportOptions: [2, 1, 0, -1, -2].map((v) => ({ v, label: `${v > 0 ? "+" : ""}${v} ${loc(cfg.rapport[v])}`, selected: v === f.rapport })),
    }));
    context.regions = sys.regions.map((r, index) => ({ ...r, index }));
    context.tollText = sys.noise.value ? loc(cfg.noise.tolls[sys.noise.value]) : loc("TLC.Noise.Quiet");
    context.travelActions = Object.entries(cfg.travelActions).map(([key, label]) => ({ key, label: loc(label), hint: loc(`TLC.Travel.Hint.${key}`) }));
    context.caravanTypes = Object.entries(cfg.caravanTypes).map(([key, label]) => ({ key, label: loc(label), selected: key === sys.caravan.type }));
    context.passengerDiceLeft = Math.max(0, sys.passengerCount - sys.travel.passengerDice);
    return context;
  }

  activateListeners(html) {
    super.activateListeners(html);
    if (!this.isEditable) return;

    html.on("click", ".travel-action", (ev) => {
      ev.preventDefault();
      travelAction(this.actor, ev.currentTarget.dataset.action);
    });
    html.on("click", ".travel-extra", (ev) => {
      ev.preventDefault();
      buyExtraAction(this.actor);
    });
    html.on("click", ".travel-reset", (ev) => {
      ev.preventDefault();
      this.actor.update({ "system.travel.used": 0, "system.travel.extra": 0, "system.travel.passengerDice": 0 });
    });
    html.on("click", ".run-upkeep", (ev) => {
      ev.preventDefault();
      upkeep(this.actor);
    });
    html.on("click", ".inspect", this._onInspect.bind(this));
    html.on("click", ".crew-remove", (ev) => {
      ev.preventDefault();
      const id = ev.currentTarget.closest("[data-crew-id]").dataset.crewId;
      this.actor.removeCrew(id);
    });
    html.on("click", ".crew-reset", (ev) => {
      ev.preventDefault();
      const scope = ev.currentTarget.dataset.scope;
      for (const a of this.actor.system.crewActors) if (a.isOwner) a.resetUses(scope);
      ui.notifications.info(game.i18n.format("TLC.Reset.Done", { scope: loc(`TLC.Reset.${scope}`) }));
    });
    html.on("click", ".faction-token", this._onFactionToken.bind(this));
    html.on("click", ".gear-to-crew", this._onGearToCrew.bind(this));
    html.on("click", ".vehicle-gear-use", async (ev) => {
      const item = this._itemFrom(ev);
      if (!item || item.system.unlimited || item.system.depleted) return;
      await item.update({ "system.uses.spent": item.system.uses.spent + 1 });
    });
  }

  async _onInspect(event) {
    event.preventDefault();
    const choice = await foundry.applications.api.DialogV2.wait({
      window: { title: loc("TLC.Inspect.Title") },
      content: `<p>${loc("TLC.Inspect.Prompt")}</p>`,
      buttons: [
        { action: "found", label: loc("TLC.Inspect.Found"), icon: "fas fa-magnifying-glass", default: true },
        { action: "starting", label: loc("TLC.Inspect.Starting"), icon: "fas fa-car" },
      ],
      rejectClose: false,
    });
    if (!choice) return;
    await this.actor.inspect({ starting: choice === "starting" });
  }

  async _onFactionToken(event) {
    event.preventDefault();
    const index = Number(event.currentTarget.closest("[data-index]").dataset.index);
    const box = Number(event.currentTarget.dataset.box);
    const factions = this._sourceArray("factions");
    const f = factions[index];
    if (!f) return;
    f.tokens = box + 1 === f.tokens ? box : box + 1;
    await this.actor.update({ "system.factions": factions });
  }

  async _onGearToCrew(event) {
    event.preventDefault();
    const item = this._itemFrom(event);
    const crew = this.actor.system.crewActors.filter((a) => a.isOwner);
    if (!item || !crew.length) return ui.notifications.warn(loc("TLC.Travel.NoCrew"));
    const options = crew
      .map((a) => {
        const inv = a.system.inventory;
        const load = inv.slots ? ` (${inv.used}/${inv.max})` : "";
        return `<option value="${a.id}">${foundry.utils.escapeHTML(a.name)}${load}</option>`;
      })
      .join("");
    const id = await foundry.applications.api.DialogV2.prompt({
      window: { title: loc("TLC.Vehicle.GiveTo") },
      content: `<div class="form-group"><label>${loc("TLC.Vehicle.GiveTo")}</label><select name="who">${options}</select></div>`,
      ok: { callback: (e, b) => b.form.elements.who.value },
      rejectClose: false,
    });
    const actor = game.actors.get(id);
    if (!actor) return;
    await actor.createEmbeddedDocuments("Item", [item.toObject()]);
    await item.delete();
  }

  async _onDropActor(event, data) {
    if (!this.isEditable) return false;
    const actor = await Actor.implementation.fromDropData(data);
    if (!actor) return false;
    if (actor.type === "traveler") return this.actor.addCrew(actor);
    if (actor.type === "faction") return this.actor.addFaction({ name: actor.name, uuid: actor.uuid, rapport: actor.system.rapport });
    return false;
  }
}
