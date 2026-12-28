import { TLC } from "../helpers/config.mjs";
import { requiredInteger, requiredPositiveInteger, clockList, clampTrack } from "./fields.mjs";

const fields = foundry.data.fields;

export default class TravelerData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const gambits = {};
    for (const key of Object.keys(TLC.gambits)) {
      gambits[key] = new fields.SchemaField({
        value: new fields.NumberField({ ...requiredPositiveInteger, max: TLC.gambitMax, initial: 0 }),
      });
    }

    return {
      imprint: new fields.StringField(),
      gambitSet: new fields.StringField({ initial: "standard", choices: Object.keys(TLC.gambitSets) }),

      age: new fields.StringField(),
      background: new fields.StringField(),
      look: new fields.StringField(),
      inadequacy: new fields.StringField(),
      calling: new fields.StringField(),
      newTruth: new fields.StringField(),

      gambits: new fields.SchemaField(gambits),

      harm: new fields.SchemaField({
        value: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
        max: new fields.NumberField({ ...requiredPositiveInteger, min: 1, initial: 8 }),
        turningPoint: new fields.NumberField({ ...requiredPositiveInteger, initial: 4 }),
        label: new fields.StringField({ initial: "harm", choices: Object.keys(TLC.trackLabels) }),
      }),
      hardTruth: new fields.SchemaField({
        enabled: new fields.BooleanField({ initial: false }),
        value: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
        max: new fields.NumberField({ ...requiredPositiveInteger, min: 1, initial: 8 }),
      }),
      heroism: new fields.SchemaField({
        value: new fields.NumberField({ ...requiredPositiveInteger, initial: 1 }),
        bonus: new fields.NumberField({ ...requiredInteger, initial: 0 }),
      }),
      inventory: new fields.SchemaField({
        slots: new fields.BooleanField({ initial: true }),
        base: new fields.NumberField({ ...requiredPositiveInteger, initial: 7 }),
        bonus: new fields.NumberField({ ...requiredInteger, initial: 0 }),
      }),

      status: new fields.StringField({ initial: "", blank: true }),
      clocks: clockList(),
      vehicle: new fields.StringField(),
      description: new fields.HTMLField(),
    };
  }

  get gambitKeys() {
    return TLC.gambitSets[this.gambitSet] ?? TLC.gambitSets.standard;
  }

  get vehicleActor() {
    if (!this.vehicle || !game.actors) return null;
    const actor = game.actors.get(this.vehicle);
    return actor?.type === "vehicle" ? actor : null;
  }

  prepareDerivedData() {
    const items = this.parent.items;
    const active = items.filter((i) => i.type === "ability" && i.system.active);
    const keys = new Set(active.map((i) => i.system.key).filter(Boolean));

    const heroismBonus = active.reduce((n, i) => n + (i.system.heroismBonus || 0), 0);
    this.heroism.max = Math.max(1, TLC.heroism.base + this.heroism.bonus + heroismBonus);
    this.heroism.value = Math.clamp(this.heroism.value, 0, this.heroism.max);

    const collector = keys.has("collector");
    let used = 0;
    let capacity = 0;
    let armor = 0;
    for (const item of items) {
      if (item.type !== "gear") continue;
      let size = item.system.size;
      if (collector && item.system.isAlien) size = Math.max(1, size - 1);
      item.system.effectiveSize = size;
      used += size;
      capacity += item.system.capacity || 0;
      if (item.system.armorActive) armor += item.system.armor || 0;
    }
    const abilityInventory = active.reduce((n, i) => n + (i.system.inventoryBonus || 0), 0);
    this.inventory.max = Math.max(0, this.inventory.base + this.inventory.bonus + abilityInventory + capacity);
    this.inventory.used = used;
    this.inventory.over = this.inventory.slots && used > this.inventory.max;
    this.armor = armor + active.reduce((n, i) => n + (i.system.armorBonus || 0), 0);

    if (this.harm.turningPoint > this.harm.max) this.harm.turningPoint = this.harm.max;
    clampTrack(this.harm);
    this.harm.worsening = this.harm.value > this.harm.turningPoint;
    this.harm.dead = this.harm.value >= this.harm.max;
    clampTrack(this.hardTruth);
    this.hardTruth.full = this.hardTruth.enabled && this.hardTruth.value >= this.hardTruth.max;

    for (const c of this.clocks) {
      c.value = Math.clamp(c.value, 0, c.max);
      c.full = c.value >= c.max;
    }

    this.statusDice = this.status === "undaunted" ? 1 : 0;
  }
}
