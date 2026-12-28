import { TLC } from "../helpers/config.mjs";
import { requiredInteger, requiredPositiveInteger, track, clampTrack } from "./fields.mjs";

const fields = foundry.data.fields;

export default class VehicleData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      frame: new fields.StringField({ initial: "compact", choices: Object.keys(TLC.frames) }),
      age: new fields.StringField(),
      look: new fields.StringField(),
      origin: new fields.StringField(),

      caravan: new fields.SchemaField({
        type: new fields.StringField({ initial: "kin" }),
        hook: new fields.StringField(),
      }),

      fuel: track(6, 2),
      supply: track(8, 2),
      noise: track(TLC.noise.max, 0),
      hunger: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),

      wear: new fields.SchemaField({
        value: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
        bonus: new fields.NumberField({ ...requiredInteger, initial: 0 }),
      }),
      repair: track(4),
      modification: new fields.SchemaField({
        value: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
        max: new fields.NumberField({ ...requiredPositiveInteger, min: 1, initial: 4 }),
        target: new fields.StringField(),
      }),
      storageBonus: new fields.NumberField({ ...requiredInteger, initial: 0 }),
      seatBonus: new fields.NumberField({ ...requiredInteger, initial: 0 }),

      travel: new fields.SchemaField({
        used: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
        extra: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
        passengerDice: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
      }),

      region: new fields.SchemaField({
        name: new fields.StringField(),
        noiseIncrease: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
        wayOut: new fields.StringField(),
        wayOutDone: new fields.BooleanField({ initial: false }),
        extraDetours: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
      }),

      passengers: new fields.ArrayField(
        new fields.SchemaField({
          name: new fields.StringField(),
          pro: new fields.StringField(),
          con: new fields.StringField(),
          notes: new fields.StringField(),
        }),
      ),
      factions: new fields.ArrayField(
        new fields.SchemaField({
          name: new fields.StringField(),
          uuid: new fields.StringField(),
          rapport: new fields.NumberField({ ...requiredInteger, min: -2, max: 2, initial: 0 }),
          tokens: new fields.NumberField({ ...requiredPositiveInteger, max: 2, initial: 0 }),
        }),
      ),
      regions: new fields.ArrayField(
        new fields.SchemaField({
          name: new fields.StringField(),
          done: new fields.BooleanField({ initial: false }),
        }),
      ),
      crew: new fields.ArrayField(
        new fields.SchemaField({
          id: new fields.StringField(),
          uuid: new fields.StringField(),
          name: new fields.StringField(),
        }),
      ),
      description: new fields.HTMLField(),
    };
  }

  get frameData() {
    return TLC.frames[this.frame] ?? TLC.frames.compact;
  }

  get crewActors() {
    if (!game.actors) return [];
    return this.crew.map((c) => game.actors.get(c.id)).filter((a) => a?.type === "traveler");
  }

  prepareDerivedData() {
    const frame = this.frameData;
    let wearBonus = 0;
    let storageBonus = 0;
    const features = { pro: [], major: [], minor: [], mod: [] };
    let storageUsed = 0;
    for (const item of this.parent.items) {
      if (item.type === "feature") {
        wearBonus += item.system.wearBonus || 0;
        storageBonus += item.system.storageBonus || 0;
        (features[item.system.kind] ?? features.pro).push(item);
      } else if (item.type === "gear") {
        storageUsed += item.system.size || 0;
      }
    }

    this.fuelBurn = frame.fuelBurn;
    this.seats = frame.seats + this.seatBonus;
    this.storage = {
      max: Math.max(0, frame.storage + this.storageBonus + storageBonus),
      used: storageUsed,
    };
    this.storage.over = this.storage.used > this.storage.max;

    this.wear.max = Math.max(1, frame.wear + this.wear.bonus + wearBonus);
    clampTrack(this.wear);
    this.wear.destroyed = this.wear.value >= this.wear.max;
    clampTrack(this.repair);
    clampTrack(this.modification);
    clampTrack(this.fuel);
    clampTrack(this.supply);
    clampTrack(this.noise);

    this.passengerCount = this.passengers.length;
    this.supplyNeed = 1 + Math.ceil(this.passengerCount / 2);
    this.travel.max = TLC.travelActionsPerPhase + this.travel.extra;
    this.travel.left = Math.max(0, this.travel.max - this.travel.used);
    this.tokenTotal = this.factions.reduce((n, f) => n + f.tokens, 0);
    this.featureCounts = Object.fromEntries(Object.entries(features).map(([k, v]) => [k, v.length]));
  }
}
