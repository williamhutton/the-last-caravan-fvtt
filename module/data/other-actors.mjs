import { requiredInteger, requiredPositiveInteger, track, clampTrack } from "./fields.mjs";

const fields = foundry.data.fields;

export class NpcData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      faction: new fields.StringField(),
      tier: new fields.NumberField({ ...requiredPositiveInteger, initial: 1 }),
      health: track(4),
      armor: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
      inventorySize: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
      abilities: new fields.StringField(),
      kind: new fields.StringField({ initial: "human" }),
      description: new fields.HTMLField(),
    };
  }

  prepareDerivedData() {
    clampTrack(this.health);
    this.health.down = this.health.max > 0 && this.health.value >= this.health.max;
    this.health.left = Math.max(0, this.health.max - this.health.value);
  }
}

export class FactionData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      tier: new fields.NumberField({ ...requiredPositiveInteger, initial: 1 }),
      side: new fields.StringField({ initial: "human" }),
      major: new fields.BooleanField({ initial: false }),
      rapport: new fields.NumberField({ ...requiredInteger, min: -2, max: 2, initial: 0 }),
      tokens: track(2),
      summary: new fields.StringField(),
      goals: new fields.StringField(),
      persons: new fields.StringField(),
      assets: new fields.StringField(),
      benefits: new fields.HTMLField(),
      description: new fields.HTMLField(),
    };
  }
}

export class ClockData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      progress: track(4),
      description: new fields.HTMLField(),
    };
  }

  prepareDerivedData() {
    clampTrack(this.progress);
  }
}
