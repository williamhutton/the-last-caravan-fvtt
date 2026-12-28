import TlcRollerApp from "../applications/roll.mjs";

export class TlcActorSheet extends foundry.appv1.sheets.ActorSheet {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["tlc", "sheet", "actor"],
      width: 720,
      height: 760,
      tabs: [{ navSelector: ".sheet-tabs", contentSelector: ".sheet-body", initial: "main" }],
      dragDrop: [{ dragSelector: ".item-list .item", dropSelector: null }],
    });
  }

  static ARRAY_FIELDS = [];

  get template() {
    return `systems/tlc/templates/actor/${this.actor.type}-sheet.hbs`;
  }

  async getData() {
    const context = await super.getData();
    const TextEditor = foundry.applications.ux.TextEditor.implementation;
    context.system = this.actor.system;
    context.source = this.actor.system._source ?? this.actor._source.system;
    context.config = CONFIG.TLC;
    context.isGM = game.user.isGM;
    context.owner = this.actor.isOwner;
    context.editable = this.isEditable;
    context.enrichedDescription = await TextEditor.enrichHTML(this.actor.system.description ?? "", {
      secrets: this.actor.isOwner,
      relativeTo: this.actor,
    });
    context.items = this.actor.items.contents.slice().sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
    return context;
  }

  _getHeaderButtons() {
    const buttons = super._getHeaderButtons();
    if (["traveler", "npc", "vehicle"].includes(this.actor.type)) {
      buttons.unshift({
        label: game.i18n.localize("TLC.Roll.Button"),
        class: "tlc-roll-sheet",
        icon: "fas fa-dice",
        onclick: () => new TlcRollerApp({ actor: this.actor }).render(true),
      });
    }
    return buttons;
  }

  activateListeners(html) {
    super.activateListeners(html);
    const root = html[0];

    const autoGrow = (el) => {
      if (el.offsetParent === null) return;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight + 4}px`;
    };
    setTimeout(() => root.querySelectorAll("textarea.auto-grow").forEach(autoGrow), 0);
    root.querySelectorAll("textarea.auto-grow").forEach((el) => el.addEventListener("input", () => autoGrow(el)));
    root.querySelectorAll(".sheet-tabs .item").forEach((tab) =>
      tab.addEventListener("click", () => setTimeout(() => root.querySelectorAll("textarea.auto-grow").forEach(autoGrow), 0)),
    );

    html.on("click", ".item .item-name", (ev) => {
      const li = ev.currentTarget.closest(".item");
      li?.querySelector(".item-summary")?.classList.toggle("open");
    });
    html.on("click", ".item-show", (ev) => this._itemFrom(ev)?.show());
    html.on("click", "a.actor-open[data-uuid]", async (ev) => {
      ev.preventDefault();
      (await fromUuid(ev.currentTarget.dataset.uuid))?.sheet.render(true);
    });

    if (!this.isEditable) return;

    html.on("click", ".tlc-track .pip", this._onTrackClick.bind(this));
    html.on("click", ".tlc-clock .clock-seg", (ev) => this._onClockClick(ev, 1));
    html.on("contextmenu", ".tlc-clock .clock-seg", (ev) => this._onClockClick(ev, -1));
    html.on("click", ".item-create", this._onItemCreate.bind(this));
    html.on("click", ".item-edit", (ev) => this._itemFrom(ev)?.sheet.render(true));
    html.on("click", ".item-delete", (ev) => this._itemFrom(ev)?.delete());
    html.on("change", ".item-field", this._onItemField.bind(this));
    html.on("click", ".rollable", this._onRoll.bind(this));
    html.on("click", ".array-add", this._onArrayAdd.bind(this));
    html.on("click", ".array-delete", this._onArrayDelete.bind(this));
  }

  _itemFrom(event) {
    const id = event.currentTarget.closest("[data-item-id]")?.dataset.itemId;
    return id ? this.actor.items.get(id) : null;
  }

  async _onTrackClick(event) {
    event.preventDefault();
    const pip = event.currentTarget;
    const track = pip.closest(".tlc-track");
    const index = Number(pip.dataset.index);
    const current = Number(track.dataset.value) || 0;
    const value = index + 1 === current ? index : index + 1;
    const key = track.dataset.key;
    if (!key) return;
    const itemId = track.dataset.itemId;
    if (itemId) return this.actor.items.get(itemId)?.update({ [key]: value });
    return this.actor.update({ [key]: value });
  }

  async _onClockClick(event, direction) {
    event.preventDefault();
    const seg = event.currentTarget;
    const svg = seg.closest(".tlc-clock");
    const current = Number(svg.dataset.value) || 0;
    const max = Number(svg.dataset.max) || 1;
    let value;
    if (direction < 0) value = Math.max(0, current - 1);
    else {
      const index = Number(seg.dataset.index);
      value = index + 1 === current ? index : index + 1;
    }
    value = Math.clamp(value, 0, max);
    if (svg.dataset.key) {
      const itemId = svg.dataset.itemId;
      if (itemId) return this.actor.items.get(itemId)?.update({ [svg.dataset.key]: value });
      return this.actor.update({ [svg.dataset.key]: value });
    }
    if (svg.dataset.index !== undefined && this.actor.system.clocks) {
      const clocks = foundry.utils.deepClone(this.actor.system._source?.clocks ?? this.actor._source.system.clocks);
      const c = clocks[Number(svg.dataset.index)];
      if (!c) return;
      c.value = value;
      return this.actor.update({ "system.clocks": clocks });
    }
  }

  async _onItemCreate(event) {
    event.preventDefault();
    const el = event.currentTarget;
    const type = el.dataset.type;
    const system = {};
    for (const [k, v] of Object.entries(el.dataset)) {
      if (!k.startsWith("system") || k === "system") continue;
      const key = k.slice(6);
      system[key.charAt(0).toLowerCase() + key.slice(1)] = isNaN(v) || v === "" ? v : Number(v);
    }
    const [item] = await this.actor.createEmbeddedDocuments("Item", [
      { name: el.dataset.name || game.i18n.format("TLC.Item.New", { type: game.i18n.localize(`TYPES.Item.${type}`) }), type, system },
    ]);
    item?.sheet.render(true);
  }

  async _onItemField(event) {
    const el = event.currentTarget;
    const item = this._itemFrom(event);
    if (!item) return;
    const value = el.type === "checkbox" ? el.checked : el.type === "number" ? Number(el.value) : el.value;
    await item.update({ [el.dataset.field]: value });
  }

  _onRoll(event) {
    event.preventDefault();
    const d = event.currentTarget.dataset;
    new TlcRollerApp({
      actor: this.actor,
      type: d.rollType,
      gambit: d.gambit,
      itemId: d.itemId,
      target: d.target,
      tier: d.tier,
      note: d.note,
    }).render(true);
  }

  _sourceArray(name) {
    return foundry.utils.deepClone(foundry.utils.getProperty(this.actor._source.system, name) ?? []);
  }

  async _onArrayAdd(event) {
    event.preventDefault();
    const name = event.currentTarget.dataset.array;
    const defaults = JSON.parse(event.currentTarget.dataset.defaults ?? "{}");
    const array = this._sourceArray(name);
    array.push(defaults);
    await this.actor.update({ [`system.${name}`]: array });
  }

  async _onArrayDelete(event) {
    event.preventDefault();
    const el = event.currentTarget.closest("[data-array][data-index]");
    const name = el.dataset.array;
    const array = this._sourceArray(name);
    array.splice(Number(el.dataset.index), 1);
    await this.actor.update({ [`system.${name}`]: array });
  }

  _getSubmitData(updateData = {}) {
    const data = super._getSubmitData(updateData);
    for (const name of this.constructor.ARRAY_FIELDS) {
      const prefix = `system.${name}.`;
      const keys = Object.keys(data).filter((k) => k.startsWith(prefix));
      if (!keys.length) continue;
      const array = this._sourceArray(name);
      for (const key of keys) {
        const [index, ...path] = key.slice(prefix.length).split(".");
        const entry = array[Number(index)];
        if (entry) foundry.utils.setProperty(entry, path.join("."), data[key]);
        delete data[key];
      }
      data[`system.${name}`] = array;
    }
    return data;
  }

  async _onDropItem(event, data) {
    if (!this.isEditable) return false;
    const item = await Item.implementation.fromDropData(data);
    if (!item) return false;
    if (item.parent === this.actor) return this._onSortItem(event, item.toObject());
    const created = await super._onDropItem(event, data);
    const source = item.parent;
    if (created && source instanceof Actor && source.isOwner && item.type === "gear" && source !== this.actor) {
      await item.delete();
    }
    return created;
  }
}
