export class TlcItemSheet extends foundry.appv1.sheets.ItemSheet {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["tlc", "sheet", "item"],
      width: 560,
      height: 560,
      tabs: [{ navSelector: ".sheet-tabs", contentSelector: ".sheet-body", initial: "main" }],
      dragDrop: [{ dragSelector: null, dropSelector: null }],
    });
  }

  get template() {
    return `systems/tlc/templates/item/${this.item.type}-sheet.hbs`;
  }

  async getData() {
    const context = await super.getData();
    const TextEditor = foundry.applications.ux.TextEditor.implementation;
    const cfg = CONFIG.TLC;
    context.system = this.item.system;
    context.config = cfg;
    context.editable = this.isEditable;
    context.enrichedDescription = await TextEditor.enrichHTML(this.item.system.description ?? "", {
      secrets: this.item.isOwner,
      relativeTo: this.item,
    });

    if (this.item.type === "imprint") {
      const sys = this.item.system;
      context.gambits = Object.keys(cfg.gambits).map((key) => ({
        key,
        label: game.i18n.localize(cfg.gambits[key]),
        value: sys.gambits[key],
        inSet: cfg.gambitSets[sys.gambitSet].includes(key),
      }));
      context.triggersText = sys.triggers.join("\n");
    }
    return context;
  }

  activateListeners(html) {
    super.activateListeners(html);
    if (!this.isEditable) return;
    html.on("click", ".tlc-track .pip", async (ev) => {
      const pip = ev.currentTarget;
      const track = pip.closest(".tlc-track");
      const index = Number(pip.dataset.index);
      const current = Number(track.dataset.value) || 0;
      await this.item.update({ [track.dataset.key]: index + 1 === current ? index : index + 1 });
    });
    html.on("click", ".link-delete", async (ev) => {
      ev.preventDefault();
      const uuid = ev.currentTarget.dataset.uuid;
      const links = this.item.system.abilities.filter((l) => l.uuid !== uuid);
      await this.item.update({ "system.abilities": links });
    });
    html.on("click", "a.link-open[data-uuid]", async (ev) => {
      ev.preventDefault();
      (await fromUuid(ev.currentTarget.dataset.uuid))?.sheet.render(true);
    });
  }

  _getSubmitData(updateData = {}) {
    const data = super._getSubmitData(updateData);
    if ("triggersText" in data) {
      data["system.triggers"] = String(data.triggersText)
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      delete data.triggersText;
    }
    return data;
  }

  _canDragDrop() {
    return this.isEditable;
  }

  async _onDrop(event) {
    if (this.item.type !== "imprint") return;
    const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
    if (data?.type !== "Item") return;
    const source = await Item.implementation.fromDropData(data);
    if (source?.type === "ability") await this.item.addAbilityLink(source);
  }
}
