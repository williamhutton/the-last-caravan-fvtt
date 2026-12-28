import { TLC } from "../helpers/config.mjs";

export default class TlcItem extends Item {
  static ICONS = {
    imprint: "systems/tlc/ui/actors/character.svg",
    ability: "icons/svg/light.svg",
    feature: "systems/tlc/ui/actors/vehicle.svg",
  };

  static #replaceable(img) {
    return !img || img === Item.DEFAULT_ICON || TLC.legacyGearIcons.includes(img);
  }

  async _preCreate(data, options, user) {
    const allowed = await super._preCreate(data, options, user);
    if (allowed === false) return false;
    if (this.type === "gear") {
      if (TlcItem.#replaceable(this.img)) this.updateSource({ img: TLC.gearIcon });
      return;
    }
    const icon = TlcItem.ICONS[this.type];
    if (icon && (!this.img || this.img === Item.DEFAULT_ICON)) this.updateSource({ img: icon });
  }

  async _preUpdate(changes, options, user) {
    const allowed = await super._preUpdate(changes, options, user);
    if (allowed === false) return false;
    if (this.type !== "gear" || "img" in changes || !TLC.legacyGearIcons.includes(this.img)) return;
    changes.img = TLC.gearIcon;
  }

  async show() {
    const sys = this.system;
    const tags = [];
    if (this.type === "gear") {
      tags.push(sys.statLine);
      if (sys.tags) tags.push(sys.tags);
      if (sys.traits) tags.push(sys.traits);
    }
    const content = await foundry.applications.handlebars.renderTemplate(
      "systems/tlc/templates/chat/item.hbs",
      {
        name: this.name,
        img: this.img,
        type: game.i18n.localize(`TYPES.Item.${this.type}`),
        tags: tags.join(" · "),
        description: sys.description,
      },
    );
    return ChatMessage.create({
      user: game.user.id,
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      content,
    });
  }

  async addAbilityLink(source) {
    if (this.type !== "imprint" || source?.type !== "ability") return;
    const links = foundry.utils.deepClone(this.system.abilities);
    if (links.some((l) => l.uuid === source.uuid || l.name === source.name)) {
      return ui.notifications.warn(game.i18n.localize("TLC.Errors.LinkExists"));
    }
    links.push({ id: source.id, uuid: source.uuid, name: source.name, type: source.type });
    await this.update({ "system.abilities": links });
  }
}
