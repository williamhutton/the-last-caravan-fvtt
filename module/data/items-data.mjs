import { TLC } from "../helpers/config.mjs";
import { requiredInteger, requiredPositiveInteger, track } from "./fields.mjs";

const fields = foundry.data.fields;

function linkList() {
  return new fields.ArrayField(
    new fields.SchemaField({
      id: new fields.StringField(),
      uuid: new fields.StringField(),
      name: new fields.StringField(),
      type: new fields.StringField(),
    }),
  );
}

export class ImprintData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const gambits = {};
    for (const key of Object.keys(TLC.gambits)) {
      gambits[key] = new fields.NumberField({ ...requiredPositiveInteger, max: TLC.gambitMax, initial: 0 });
    }
    return {
      key: new fields.StringField(),
      requires: new fields.StringField(),
      tagline: new fields.StringField(),
      color: new fields.ColorField({ initial: "#c9c2b0" }),
      token: new fields.StringField(),
      gambitSet: new fields.StringField({ initial: "standard", choices: Object.keys(TLC.gambitSets) }),
      gambits: new fields.SchemaField(gambits),
      trackLabel: new fields.StringField({ initial: "harm", choices: Object.keys(TLC.trackLabels) }),
      harmMax: new fields.NumberField({ ...requiredPositiveInteger, min: 1, initial: 8 }),
      turningPoint: new fields.NumberField({ ...requiredPositiveInteger, initial: 4 }),
      hardTruth: new fields.BooleanField({ initial: false }),
      inventorySlots: new fields.BooleanField({ initial: true }),
      inventoryBase: new fields.NumberField({ ...requiredPositiveInteger, initial: 7 }),
      startingHeroism: new fields.NumberField({ ...requiredPositiveInteger, initial: 1 }),
      inadequacyLabel: new fields.StringField({ initial: "" }),
      triggers: new fields.ArrayField(new fields.StringField()),
      abilities: linkList(),
      transformsInto: new fields.StringField(),
      starterItems: new fields.StringField(),
      description: new fields.HTMLField(),
    };
  }
}

export class AbilityData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      key: new fields.StringField(),
      imprint: new fields.StringField(),
      requires: new fields.StringField(),
      active: new fields.BooleanField({ initial: false }),
      uses: track(0),
      per: new fields.StringField({ initial: "" }),
      heroismBonus: new fields.NumberField({ ...requiredInteger, initial: 0 }),
      inventoryBonus: new fields.NumberField({ ...requiredInteger, initial: 0 }),
      armorBonus: new fields.NumberField({ ...requiredInteger, initial: 0 }),
      trigger: new fields.StringField(),
      description: new fields.HTMLField(),
    };
  }
}

export class GearData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      category: new fields.StringField({ initial: "basic" }),
      size: new fields.NumberField({ ...requiredPositiveInteger, initial: 1 }),
      uses: new fields.SchemaField({
        spent: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
        max: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
      }),
      refill: new fields.StringField({ initial: "normal", choices: Object.keys(TLC.refill) }),
      tags: new fields.StringField(),
      traits: new fields.StringField(),
      harm: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
      armor: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
      heal: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
      targets: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
      capacity: new fields.NumberField({ ...requiredInteger, initial: 0 }),
      armorActive: new fields.BooleanField({ initial: false }),
      description: new fields.HTMLField(),
    };
  }

  get isAlien() {
    return /\balien\b/i.test(this.tags);
  }

  get isWeapon() {
    return this.harm > 0;
  }

  prepareDerivedData() {
    if (this.uses.spent > this.uses.max) this.uses.spent = this.uses.max;
    this.unlimited = this.uses.max === 0;
    this.uses.left = this.unlimited ? null : this.uses.max - this.uses.spent;
    this.depleted = !this.unlimited && this.uses.left <= 0;
    this.refillCode = TLC.refillCodes[this.refill] ?? "";
    this.statLine = this.unlimited
      ? `${this.size}`
      : `${this.size} / ${this.uses.max}${this.refillCode}`;
  }
}

export class FeatureData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      kind: new fields.StringField({ initial: "pro", choices: Object.keys(TLC.featureKinds) }),
      roll: new fields.NumberField({ ...requiredPositiveInteger, max: 6, initial: 0 }),
      wearBonus: new fields.NumberField({ ...requiredInteger, initial: 0 }),
      storageBonus: new fields.NumberField({ ...requiredInteger, initial: 0 }),
      restriction: new fields.StringField(),
      description: new fields.HTMLField(),
    };
  }
}
