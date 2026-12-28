import { TlcActorSheet } from "./actor-sheet.mjs";

export class TlcNpcSheet extends TlcActorSheet {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["tlc", "sheet", "actor", "npc"],
      width: 560,
      height: 620,
    });
  }

  async getData() {
    const context = await super.getData();
    context.gear = context.items.filter((i) => i.type === "gear");
    context.kinds = ["human", "alien", "creature"].map((k) => ({
      key: k,
      label: game.i18n.localize(`TLC.Npc.Kind.${k}`),
      selected: k === this.actor.system.kind,
    }));
    return context;
  }

  activateListeners(html) {
    super.activateListeners(html);
    if (!this.isEditable) return;
    html.on("click", ".npc-gear-use", async (ev) => {
      const item = this._itemFrom(ev);
      if (!item || item.system.unlimited || item.system.depleted) return;
      await item.update({ "system.uses.spent": item.system.uses.spent + 1 });
    });
  }
}

export class TlcFactionSheet extends TlcActorSheet {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["tlc", "sheet", "actor", "faction"],
      width: 620,
      height: 720,
    });
  }

  async getData() {
    const context = await super.getData();
    const TextEditor = foundry.applications.ux.TextEditor.implementation;
    context.enrichedBenefits = await TextEditor.enrichHTML(this.actor.system.benefits ?? "", { relativeTo: this.actor });
    context.rapportOptions = [2, 1, 0, -1, -2].map((v) => ({
      v,
      label: `${v > 0 ? "+" : ""}${v} ${game.i18n.localize(CONFIG.TLC.rapport[v])}`,
      selected: v === this.actor.system.rapport,
    }));
    context.sides = ["human", "alien", "other"].map((k) => ({
      key: k,
      label: game.i18n.localize(`TLC.Faction.Side.${k}`),
      selected: k === this.actor.system.side,
    }));
    return context;
  }
}

export class TlcClockSheet extends foundry.appv1.sheets.ActorSheet {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["tlc", "sheet", "actor", "clock"],
      width: 320,
      height: 460,
    });
  }

  get template() {
    return "systems/tlc/templates/actor/clock-sheet.hbs";
  }

  async getData() {
    const context = await super.getData();
    const TextEditor = foundry.applications.ux.TextEditor.implementation;
    context.enrichedDescription = await TextEditor.enrichHTML(this.actor.system.description ?? "", {
      secrets: this.actor.isOwner,
    });
    context.system = this.actor.system;
    context.config = CONFIG.TLC;
    return context;
  }

  activateListeners(html) {
    super.activateListeners(html);
    if (!this.isEditable) return;
    const tick = async (delta) => {
      const p = this.actor.system.progress;
      await this.actor.update({ "system.progress.value": Math.clamp(p.value + delta, 0, p.max) });
    };
    html.on("click", ".tlc-clock .clock-seg", async (ev) => {
      ev.preventDefault();
      const index = Number(ev.currentTarget.dataset.index);
      const current = this.actor.system.progress.value;
      await this.actor.update({ "system.progress.value": index + 1 === current ? index : index + 1 });
    });
    html.on("contextmenu", ".tlc-clock", (ev) => {
      ev.preventDefault();
      tick(-1);
    });
    html.on("click", ".clock-tick", (ev) => {
      ev.preventDefault();
      tick(1);
    });
    html.on("click", ".clock-untick", (ev) => {
      ev.preventDefault();
      tick(-1);
    });
    html.on("click", ".clock-clear", (ev) => {
      ev.preventDefault();
      this.actor.update({ "system.progress.value": 0 });
    });
  }
}
