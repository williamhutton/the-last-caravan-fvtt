import { TlcActorSheet } from "./actor-sheet.mjs";
import { postCard } from "../helpers/chat.mjs";
import { contentEnabled, enabledPacks } from "../helpers/content.mjs";

const loc = (k) => game.i18n.localize(k);

const IMPRINT_PACKS = ["tlc.imprints", "tlc.lh-imprints", "tlc.wb-imprints"];

export class TlcTravelerSheet extends TlcActorSheet {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["tlc", "sheet", "actor", "traveler"],
      width: 760,
      height: 820,
    });
  }

  static ARRAY_FIELDS = ["clocks"];

  async getData() {
    const context = await super.getData();
    const actor = this.actor;
    const sys = actor.system;
    const cfg = CONFIG.TLC;

    const imprint = actor.imprintItem;
    context.imprint = imprint;
    context.color = imprint?.system.color || "#c9c2b0";
    context.tagline = imprint?.system.tagline ?? "";
    context.imprintOptions = await this._imprintOptions(imprint);
    context.isGoodBoi = sys.gambitSet === "goodboi";
    context.isFear = sys.harm.label === "fear";
    context.noSize = !sys.inventory.slots;
    context.inadequacyLabel = imprint?.system.inadequacyLabel || loc("TLC.Traveler.Inadequacy");

    context.gambits = sys.gambitKeys.map((key) => ({
      key,
      label: loc(cfg.gambits[key]),
      hint: loc(`TLC.GambitHints.${key}`),
      value: sys.gambits[key].value,
    }));

    context.harmLabel = loc(cfg.trackLabels[sys.harm.label]);
    context.harmStable = loc(sys.harm.label === "fear" ? "TLC.Harm.Brave" : "TLC.Harm.Stable");
    context.harmWorse = loc(sys.harm.label === "fear" ? "TLC.Harm.Terrified" : "TLC.Harm.Worsening");
    context.statusLabel = sys.status ? loc(cfg.status[sys.status]) : "";

    const abilityTriggers = actor.items
      .filter((i) => i.type === "ability" && i.system.active && i.system.trigger)
      .map((i) => ({ text: i.system.trigger, imprint: true }));
    context.triggers = [
      ...(imprint?.system.triggers ?? []).map((t) => ({ text: t, imprint: true })),
      ...abilityTriggers,
      ...cfg.heroism.universalTriggers.map((k) => ({ text: loc(k), imprint: false })),
    ];
    const westward = imprint?.system.requires === "westwardBound";
    context.showCalling = westward || contentEnabled("lostHighway") || contentEnabled("westwardBound") || Boolean(sys.calling);
    context.inadequacyOptions = westward ? cfg.misbehaviors : Object.values(cfg.inadequacies).map((k) => loc(k));
    context.callingOptions = westward || contentEnabled("westwardBound") ? cfg.callings : [];

    const abilities = [];
    const gear = [];
    for (const item of context.items) {
      if (item.type === "ability") abilities.push(item);
      else if (item.type === "gear") gear.push(item);
    }
    context.abilities = abilities.sort((a, b) => Number(b.system.active) - Number(a.system.active) || (a.sort ?? 0) - (b.sort ?? 0));
    context.chosenCount = abilities.filter((a) => a.system.active).length;
    context.gear = gear;

    context.clocks = sys.clocks.map((c, index) => ({ ...c, index }));
    context.vehicle = sys.vehicleActor;
    context.starterItems = imprint?.system.starterItems ?? "";
    context.hardTruthFull = sys.hardTruth.full;
    context.canTransform = sys.hardTruth.full && Boolean(imprint?.system.transformsInto);
    return context;
  }

  async _imprintOptions(current) {
    const options = [];
    const seen = new Set();
    const add = (uuid, name) => {
      if (seen.has(name)) return;
      seen.add(name);
      options.push({ uuid, name, selected: name === current?.name });
    };
    for (const pack of enabledPacks(IMPRINT_PACKS)) {
      const index = await pack.getIndex({ fields: ["sort"] });
      for (const entry of [...index].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))) add(entry.uuid, entry.name);
    }
    for (const item of game.items.filter((i) => i.type === "imprint")) {
      if (contentEnabled(item.system.requires)) add(item.uuid, item.name);
    }
    if (current && !seen.has(current.name)) add(current.uuid, current.name);
    return options;
  }

  activateListeners(html) {
    super.activateListeners(html);
    if (!this.isEditable) return;

    html.on("change", "select.imprint-select", this._onImprintSelect.bind(this));
    html.on("click", ".gain-heroism", (ev) => {
      ev.preventDefault();
      const text = ev.currentTarget.dataset.trigger;
      this.actor.gainHeroism(1, game.i18n.format("TLC.Heroism.TriggerReason", { trigger: text }));
    });
    html.on("click", ".spend-item", (ev) => {
      ev.preventDefault();
      this.actor.spendHeroism(1, loc("TLC.Heroism.Spend.ItemText"));
    });
    html.on("click", ".turning-point", (ev) => {
      ev.preventDefault();
      this.actor.rollTurningPoint();
    });
    html.on("click", ".status-clear", (ev) => {
      ev.preventDefault();
      this.actor.update({ "system.status": "" });
    });
    html.on("click", ".reset-uses", (ev) => {
      ev.preventDefault();
      this.actor.resetUses(ev.currentTarget.dataset.scope);
    });
    html.on("click", ".advance", this._onAdvance.bind(this));
    html.on("click", ".transform", (ev) => {
      ev.preventDefault();
      this.actor.transform();
    });
    html.on("click", ".remove-hard-truth", this._onRemoveHardTruth.bind(this));
    html.on("click", ".clock-add", this._onClockAdd.bind(this));
    html.on("click", ".gear-use", this._onGearUse.bind(this));
    html.on("click", ".gear-refill", this._onGearRefill.bind(this));
    html.on("click", ".gear-armor", (ev) => {
      const item = this._itemFrom(ev);
      item?.update({ "system.armorActive": !item.system.armorActive });
    });
    html.on("click", ".gear-to-vehicle", this._onGearToVehicle.bind(this));
    html.on("click", ".vehicle-unlink", (ev) => {
      ev.preventDefault();
      const vehicle = this.actor.system.vehicleActor;
      if (vehicle) vehicle.removeCrew(this.actor.id);
      else this.actor.update({ "system.vehicle": "" });
    });
    html.on("click", ".ability-active", (ev) => {
      const item = this._itemFrom(ev);
      item?.update({ "system.active": !item.system.active });
    });
  }

  async _onImprintSelect(event) {
    event.preventDefault();
    const uuid = event.currentTarget.value;
    if (!uuid) return this.actor.clearImprint();
    const source = await fromUuid(uuid);
    if (!source) return;
    await this.actor.createEmbeddedDocuments("Item", [source.toObject()]);
  }

  async _onAdvance(event) {
    event.preventDefault();
    const choice = await foundry.applications.api.DialogV2.wait({
      window: { title: loc("TLC.Advance.Title") },
      content: `<p>${loc("TLC.Advance.Prompt")}</p>`,
      buttons: [
        { action: "gambit", label: loc("TLC.Advance.Gambit"), icon: "fas fa-circle" },
        { action: "ability", label: loc("TLC.Advance.Ability"), icon: "fas fa-star" },
        { action: "harm", label: loc("TLC.Advance.Harm"), icon: "fas fa-heart" },
      ],
      rejectClose: false,
    });
    if (!choice) return;
    if (choice === "harm") await this.actor.update({ "system.harm.value": 0 });
    await postCard({
      title: this.actor.name,
      subtitle: loc("TLC.Advance.Title"),
      outcome: { label: loc(`TLC.Advance.${choice === "gambit" ? "Gambit" : choice === "ability" ? "Ability" : "Harm"}`) },
      lines: [loc(`TLC.Advance.${choice}Hint`)],
      css: "heroism",
    }, { actor: this.actor });
  }

  async _onRemoveHardTruth(event) {
    event.preventDefault();
    const sys = this.actor.system;
    if (sys.hardTruth.value <= 0) return;
    const payers = game.actors.filter((a) => a.type === "traveler" && a.id !== this.actor.id && a.isOwner && a.system.heroism.value >= 2);
    if (!payers.length) return ui.notifications.warn(loc("TLC.HardTruth.NoPayer"));
    const options = payers.map((a) => `<option value="${a.id}">${foundry.utils.escapeHTML(a.name)} (${a.system.heroism.value})</option>`).join("");
    const id = await foundry.applications.api.DialogV2.prompt({
      window: { title: loc("TLC.HardTruth.Remove") },
      content: `<p>${loc("TLC.HardTruth.RemoveHint")}</p><div class="form-group"><select name="payer">${options}</select></div>`,
      ok: { callback: (e, b) => b.form.elements.payer.value },
      rejectClose: false,
    });
    const payer = game.actors.get(id);
    if (!payer) return;
    const ok = await payer.spendHeroism(2, game.i18n.format("TLC.HardTruth.Paid", { name: this.actor.name }));
    if (ok) await this.actor.update({ "system.hardTruth.value": sys.hardTruth.value - 1 });
  }

  async _onClockAdd(event) {
    event.preventDefault();
    const sizes = Object.keys(CONFIG.TLC.clockSizes)
      .map((n) => `<option value="${n}" ${n === "4" ? "selected" : ""}>${n}</option>`)
      .join("");
    const result = await foundry.applications.api.DialogV2.prompt({
      window: { title: loc("TLC.Clock.Add") },
      content: `
        <div class="form-group"><label>${loc("TLC.Clock.Name")}</label><input type="text" name="name" autofocus /></div>
        <div class="form-group"><label>${loc("TLC.Clock.Size")}</label><select name="max">${sizes}</select></div>`,
      ok: {
        icon: "fas fa-check",
        callback: (e, b) => ({ name: b.form.elements.name.value.trim(), max: Number(b.form.elements.max.value) }),
      },
      rejectClose: false,
    });
    if (result) await this.actor.addClock(result);
  }

  async _onGearUse(event) {
    event.preventDefault();
    const item = this._itemFrom(event);
    if (!item || item.system.unlimited) return;
    if (item.system.depleted) return ui.notifications.warn(game.i18n.format("TLC.Roll.Attack.Depleted", { name: item.name }));
    const spent = item.system.uses.spent + 1;
    await item.update({ "system.uses.spent": spent });
    const lines = [loc("TLC.Gear.UseNote")];
    if (item.system.heal) lines.push(game.i18n.format("TLC.Gear.HealNote", { n: item.system.heal }));
    if (spent >= item.system.uses.max) {
      lines.push(game.i18n.format(item.system.refill === "expended" ? "TLC.Gear.Destroyed" : "TLC.Gear.OutOfUses", { name: item.name }));
    }
    await postCard({
      title: this.actor.name,
      subtitle: loc("TLC.Gear.Use"),
      outcome: { label: `${item.name} (${item.system.uses.max - spent}/${item.system.uses.max})` },
      lines,
      css: "neutral",
    }, { actor: this.actor });
  }

  async _onGearRefill(event) {
    event.preventDefault();
    const item = this._itemFrom(event);
    if (!item || item.system.uses.spent <= 0) return;
    await item.update({ "system.uses.spent": item.system.uses.spent - 1 });
  }

  async _onGearToVehicle(event) {
    event.preventDefault();
    const item = this._itemFrom(event);
    const vehicle = this.actor.system.vehicleActor;
    if (!item || !vehicle) return;
    if (!vehicle.isOwner) return ui.notifications.warn(loc("TLC.Errors.NoVehiclePermission"));
    await vehicle.createEmbeddedDocuments("Item", [item.toObject()]);
    await item.delete();
  }

  async _onDropActor(event, data) {
    if (!this.isEditable) return false;
    const actor = await Actor.implementation.fromDropData(data);
    if (actor?.type === "vehicle") return actor.addCrew(this.actor);
    return false;
  }
}
