export const TLC = {};

TLC.gambits = {
  boss: "TLC.Gambits.boss",
  science: "TLC.Gambits.science",
  drive: "TLC.Gambits.drive",
  fight: "TLC.Gambits.fight",
  harmonize: "TLC.Gambits.harmonize",
  lie: "TLC.Gambits.lie",
  rig: "TLC.Gambits.rig",
  search: "TLC.Gambits.search",
  sneak: "TLC.Gambits.sneak",
  aim: "TLC.Gambits.aim",
  talk: "TLC.Gambits.talk",
  distract: "TLC.Gambits.distract",
  teeth: "TLC.Gambits.teeth",
  chase: "TLC.Gambits.chase",
  dig: "TLC.Gambits.dig",
  friends: "TLC.Gambits.friends",
  sniff: "TLC.Gambits.sniff",
  bolt: "TLC.Gambits.bolt",
  buttons: "TLC.Gambits.buttons",
  understand: "TLC.Gambits.understand",
};

TLC.gambitSets = {
  standard: ["boss", "science", "drive", "fight", "harmonize", "lie", "rig", "search", "sneak", "aim", "talk"],
  innocent: ["distract", "science", "drive", "harmonize", "lie", "rig", "search", "sneak", "talk"],
  goodboi: ["teeth", "chase", "dig", "fight", "harmonize", "lie", "friends", "sniff", "sneak"],
  westward: ["teeth", "bolt", "drive", "fight", "harmonize", "lie", "friends", "buttons", "sniff", "sneak", "understand"],
};

TLC.gambitSetLabels = {
  standard: "TLC.Imprint.GambitSet.standard",
  innocent: "TLC.Imprint.GambitSet.innocent",
  goodboi: "TLC.Imprint.GambitSet.goodboi",
  westward: "TLC.Imprint.GambitSet.westward",
};

TLC.misbehaviors = ["Clumsy", "Defensive", "Gross", "Hypervigilant", "People Pleaser", "Stubborn"];
TLC.callings = ["Clever", "Courageous", "Curious", "Disciplined", "Empathetic", "Loyal"];

TLC.gambitMax = 4;

TLC.inadequacies = {
  regret: "TLC.Inadequacy.regret",
  recklessness: "TLC.Inadequacy.recklessness",
  fear: "TLC.Inadequacy.fear",
  detachment: "TLC.Inadequacy.detachment",
  blame: "TLC.Inadequacy.blame",
};

TLC.trackLabels = {
  harm: "TLC.Harm.Harm",
  fear: "TLC.Harm.Fear",
};

TLC.heroism = {
  base: 5,
  universalTriggers: ["TLC.Heroism.Trigger.Faction", "TLC.Heroism.Trigger.Inadequacy"],
  spend: ["TLC.Heroism.Spend.Item", "TLC.Heroism.Spend.Die", "TLC.Heroism.Spend.Harm"],
  maxHarmPerRoll: 2,
};

TLC.status = {
  "": "TLC.Status.None",
  undaunted: "TLC.Status.Undaunted",
  shattered: "TLC.Status.Shattered",
};

TLC.frames = {
  compact: { label: "TLC.Vehicle.Frame.compact", seats: 5, storage: 9, wear: 3, fuelBurn: 1 },
  peopleMover: { label: "TLC.Vehicle.Frame.peopleMover", seats: 7, storage: 15, wear: 3, fuelBurn: 1 },
  truck: { label: "TLC.Vehicle.Frame.truck", seats: 3, storage: 24, wear: 4, fuelBurn: 2 },
  offroader: { label: "TLC.Vehicle.Frame.offroader", seats: 4, storage: 9, wear: 3, fuelBurn: 2 },
  military: { label: "TLC.Vehicle.Frame.military", seats: 8, storage: 24, wear: 5, fuelBurn: 3 },
};

TLC.caravanTypes = {
  kin: "TLC.Caravan.Type.kin",
  brains: "TLC.Caravan.Type.brains",
  vets: "TLC.Caravan.Type.vets",
};

TLC.rapport = {
  2: "TLC.Rapport.2",
  1: "TLC.Rapport.1",
  0: "TLC.Rapport.0",
  "-1": "TLC.Rapport.-1",
  "-2": "TLC.Rapport.-2",
};

TLC.noise = {
  max: 5,
  detour: {
    0: "TLC.Noise.Detour.0",
    1: "TLC.Noise.Detour.1",
    2: "TLC.Noise.Detour.2",
    3: "TLC.Noise.Detour.3",
  },
  tolls: {
    1: "TLC.Noise.Toll.1",
    2: "TLC.Noise.Toll.2",
    3: "TLC.Noise.Toll.3",
    4: "TLC.Noise.Toll.4",
    5: "TLC.Noise.Toll.5",
  },
};

TLC.travelActions = {
  lieLow: "TLC.Travel.Action.lieLow",
  recover: "TLC.Travel.Action.recover",
  resupply: "TLC.Travel.Action.resupply",
  project: "TLC.Travel.Action.project",
  vehicle: "TLC.Travel.Action.vehicle",
};

TLC.travelActionsPerPhase = 3;

TLC.refill = {
  normal: "TLC.Gear.Refill.normal",
  rare: "TLC.Gear.Refill.rare",
  expended: "TLC.Gear.Refill.expended",
  unlimited: "TLC.Gear.Refill.unlimited",
};

TLC.refillCodes = { normal: "", rare: "R", expended: "E", unlimited: "" };

TLC.gearCategories = {
  basic: "TLC.Gear.Category.basic",
  imprint: "TLC.Gear.Category.imprint",
  uncommon: "TLC.Gear.Category.uncommon",
  rare: "TLC.Gear.Category.rare",
  alien: "TLC.Gear.Category.alien",
  military: "TLC.Gear.Category.military",
};

TLC.gearIcon = "systems/tlc/ui/gear/backpack.webp";

TLC.legacyGearIcons = [
  "systems/tlc/ui/gear/weapon.svg",
  "systems/tlc/ui/gear/armor.svg",
  "systems/tlc/ui/gear/gear.svg",
];

TLC.featureKinds = {
  pro: "TLC.Feature.Kind.pro",
  major: "TLC.Feature.Kind.major",
  minor: "TLC.Feature.Kind.minor",
  mod: "TLC.Feature.Kind.mod",
};

TLC.abilityPer = {
  "": "TLC.Ability.Per.none",
  encounter: "TLC.Ability.Per.encounter",
  detour: "TLC.Ability.Per.detour",
  phase: "TLC.Ability.Per.phase",
  travel: "TLC.Ability.Per.travel",
  region: "TLC.Ability.Per.region",
};

TLC.resets = {
  encounter: ["encounter"],
  detour: ["encounter", "detour"],
  phase: ["encounter", "phase"],
  travel: ["phase", "travel"],
  region: ["encounter", "detour", "phase", "travel", "region"],
};

TLC.clockSizes = { 2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 8: "8", 10: "10", 12: "12" };

TLC.clockImageSizes = [4, 6, 8, 10, 12];

TLC.rollTypes = {
  gambit: "TLC.Roll.Type.gambit",
  attack: "TLC.Roll.Type.attack",
  clock: "TLC.Roll.Type.clock",
  turningPoint: "TLC.Roll.Type.turningPoint",
  resist: "TLC.Roll.Type.resist",
  clash: "TLC.Roll.Type.clash",
  dice: "TLC.Roll.Type.dice",
};

TLC.imprintLinks = ["abilities"];
