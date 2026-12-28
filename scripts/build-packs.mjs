import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compilePack } from "@foundryvtt/foundryvtt-cli";

import { imprints, abilities } from "../packs/_data/imprints.mjs";
import { gear } from "../packs/_data/gear.mjs";
import { features } from "../packs/_data/features.mjs";
import { factions, npcs } from "../packs/_data/world.mjs";
import {
  lhAbilities,
  lhImprints,
  lhGear,
  lhTextTables,
  lhInventoryTables,
  lhTableFolders,
} from "../packs/_data/lost-highway.mjs";
import { wbAbilities, wbImprints } from "../packs/_data/westward-bound.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(ROOT, "packs", "_source");
const PACKS = path.join(ROOT, "packs");
const SYSTEM_ID = "tlc";
const manifest = JSON.parse(await readFile(path.join(ROOT, "system.json"), "utf8"));
const sourceOnly = process.argv.includes("--source-only");
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",").filter(Boolean) ?? null;

const STATS = {
  systemId: SYSTEM_ID,
  systemVersion: manifest.version,
  coreVersion: "14.368",
  createdTime: 1765000000000,
  modifiedTime: 1765000000000,
  lastModifiedBy: "tlcbuild00000000",
};

const ID_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

function makeId(...parts) {
  const hash = createHash("sha256").update(parts.join("::")).digest();
  let id = "";
  for (let i = 0; i < 16; i++) id += ID_CHARS[hash[i] % ID_CHARS.length];
  return id;
}

function slug(name) {
  return name
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const ICONS = {
  imprint: "systems/tlc/ui/actors/character.svg",
  ability: "icons/svg/light.svg",
  feature: "systems/tlc/ui/actors/vehicle.svg",
  gear: "systems/tlc/ui/gear/backpack.webp",
  npc: "systems/tlc/ui/actors/character.svg",
  npcToken: "systems/tlc/ui/actors/character-token.svg",
  faction: "systems/tlc/ui/actors/faction.svg",
};

const gearIcon = () => ICONS.gear;

function itemDoc(pack, type, name, system, { img, sort = 0, parent = null } = {}) {
  const _id = makeId(parent ?? pack, type, name);
  return {
    _id,
    _key: parent ? `!actors.items!${parent}.${_id}` : `!items!${_id}`,
    name,
    type,
    img: img ?? ICONS[type],
    system,
    effects: [],
    folder: null,
    sort,
    ownership: { default: 0 },
    flags: {},
    _stats: STATS,
  };
}

function actorDoc(pack, type, name, system, items = [], { img, token, sort = 0, linked = false, disposition = 0 } = {}) {
  const _id = makeId(pack, type, name);
  return {
    _id,
    _key: `!actors!${_id}`,
    name,
    type,
    img,
    system,
    items: items.map((i) => ({ ...i, _key: `!actors.items!${_id}.${i._id}` })),
    effects: [],
    prototypeToken: {
      name,
      actorLink: linked,
      texture: { src: token ?? img },
      disposition,
      displayName: 30,
    },
    folder: null,
    sort,
    ownership: { default: 0 },
    flags: {},
    _stats: STATS,
  };
}

const packs = {};

const buildAbilities = (pack, list, requires = "") =>
  list.map((a, i) =>
    itemDoc(pack, "ability", a.name, {
      key: a.key ?? "",
      imprint: a.imprint,
      requires,
      active: false,
      uses: { value: 0, max: a.uses ?? 0 },
      per: a.per ?? "",
      heroismBonus: a.heroismBonus ?? 0,
      inventoryBonus: a.inventoryBonus ?? 0,
      armorBonus: a.armorBonus ?? 0,
      trigger: a.trigger ?? "",
      description: a.description,
    }, { sort: (i + 1) * 100 }),
  );
packs.abilities = buildAbilities("abilities", abilities);
packs["lh-abilities"] = buildAbilities("lh-abilities", lhAbilities, "lostHighway");
packs["wb-abilities"] = buildAbilities("wb-abilities", wbAbilities, "westwardBound");

const imprintArt = (key, suffix = "") => {
  const rel = `ui/imprints/${key}${suffix}.webp`;
  return existsSync(path.join(ROOT, rel)) ? `systems/${SYSTEM_ID}/${rel}` : null;
};
const factionArt = (key) => {
  const rel = `ui/factions/${key}.webp`;
  return existsSync(path.join(ROOT, rel)) ? `systems/${SYSTEM_ID}/${rel}` : null;
};
const npcArt = (key, suffix = "") => {
  const rel = `ui/npcs/${key}${suffix}.webp`;
  return existsSync(path.join(ROOT, rel)) ? `systems/${SYSTEM_ID}/${rel}` : null;
};
const buildImprints = (pack, list, abilityPack, requires = "") => {
  const abilityByName = Object.fromEntries(packs[abilityPack].map((d) => [d.name, d]));
  return list.map((imp, i) => {
  const missing = imp.abilities.filter((n) => !abilityByName[n]);
  if (missing.length) throw new Error(`Imprint ${imp.name}: unknown abilities ${missing.join(", ")}`);
  return itemDoc(pack, "imprint", imp.name, {
    requires,
    key: imp.key,
    tagline: imp.tagline,
    color: imp.color,
    token: imprintArt(imp.key, "-token") ?? "",
    gambitSet: imp.gambitSet ?? "standard",
    gambits: imp.gambits,
    trackLabel: imp.trackLabel ?? "harm",
    harmMax: imp.harmMax ?? 8,
    turningPoint: imp.turningPoint ?? 4,
    hardTruth: imp.hardTruth ?? false,
    inventorySlots: imp.inventorySlots ?? true,
    inventoryBase: imp.inventoryBase ?? 7,
    startingHeroism: imp.startingHeroism ?? 1,
    inadequacyLabel: imp.inadequacyLabel ?? "",
    triggers: imp.triggers,
    abilities: imp.abilities.map((n) => {
      const d = abilityByName[n];
      return { id: d._id, uuid: `Compendium.${SYSTEM_ID}.${abilityPack}.Item.${d._id}`, name: d.name, type: "ability" };
    }),
    transformsInto: imp.transformsInto ?? "",
    starterItems: imp.starterItems ?? "",
    description: imp.description,
  }, { sort: (i + 1) * 100, img: imprintArt(imp.key) ?? ICONS.imprint });
  });
};
packs.imprints = buildImprints("imprints", imprints, "abilities");
packs["lh-imprints"] = buildImprints("lh-imprints", lhImprints, "lh-abilities", "lostHighway");
packs["wb-imprints"] = buildImprints("wb-imprints", wbImprints, "wb-abilities", "westwardBound");

const gearSystem = (g) => ({
  category: g.category,
  size: g.size,
  uses: { spent: 0, max: g.uses },
  refill: g.refill,
  tags: g.tags,
  traits: g.traits,
  harm: g.harm,
  armor: g.armor,
  heal: g.heal,
  targets: g.targets,
  capacity: g.capacity,
  armorActive: false,
  description: g.description,
});
packs.gear = gear.map((g, i) => itemDoc("gear", "gear", g.name, gearSystem(g), { sort: (i + 1) * 100, img: gearIcon(g) }));
const gearByName = Object.fromEntries(gear.map((g) => [g.name, g]));
packs["lh-gear"] = lhGear.map((g, i) => itemDoc("lh-gear", "gear", g.name, gearSystem(g), { sort: (i + 1) * 100, img: gearIcon(g) }));

{
  const folderIds = {};
  const folders = Object.entries(lhTableFolders).map(([key, name], i) => {
    const _id = makeId("lh-tables", "folder", key);
    folderIds[key] = _id;
    return {
      _id,
      _key: `!folders!${_id}`,
      name,
      type: "RollTable",
      sorting: "m",
      sort: (i + 1) * 100,
      folder: null,
      color: null,
      description: "",
      flags: {},
      _stats: STATS,
    };
  });

  const table = (name, folder, description, results, sort) => {
    const _id = makeId("lh-tables", "table", name);
    return {
      _id,
      _key: `!tables!${_id}`,
      name,
      img: "systems/tlc/ui/dice-black.svg",
      description: description ? `<p>${description}</p>` : "",
      formula: `1d${results.length}`,
      replacement: true,
      displayRoll: true,
      folder: folderIds[folder],
      sort,
      ownership: { default: 0 },
      flags: { [SYSTEM_ID]: { requires: "lostHighway" } },
      _stats: STATS,
      results: results.map((r, j) => {
        const rid = makeId("lh-tables", "result", name, String(j));
        return {
          _id: rid,
          _key: `!tables.results!${_id}.${rid}`,
          type: r.documentUuid ? "document" : "text",
          name: r.name ?? "",
          img: r.img ?? null,
          description: r.description ?? "",
          ...(r.documentUuid ? { documentUuid: r.documentUuid } : {}),
          weight: 1,
          range: [j + 1, j + 1],
          drawn: false,
          flags: {},
          _stats: STATS,
        };
      }),
    };
  };

  const tables = lhTextTables.map((t, i) =>
    table(t.name, t.folder, t.description, t.results.map((text) => ({ description: text })), (i + 1) * 100),
  );
  const gearDocs = Object.fromEntries(packs["lh-gear"].map((d) => [d.name, d]));
  lhInventoryTables.forEach((name, i) => {
    const items = lhGear.filter((g) => g.table === name).map((g) => gearDocs[g.name]);
    if (items.length !== 6) throw new Error(`Inventory table ${name} has ${items.length} items`);
    const results = items.map((d) => ({
      name: d.name,
      img: d.img,
      documentUuid: `Compendium.${SYSTEM_ID}.lh-gear.Item.${d._id}`,
    }));
    tables.push(table(name, "inventory", "Roll or choose a reward item. Drag the result onto a sheet to take it.", results, (i + 1) * 100));
  });
  packs["lh-tables"] = [...folders, ...tables];
}

packs.features = features.map((f, i) =>
  itemDoc("features", "feature", f.name, {
    kind: f.kind,
    roll: f.roll ?? 0,
    wearBonus: f.wearBonus ?? 0,
    storageBonus: f.storageBonus ?? 0,
    restriction: f.restriction ?? "",
    description: f.description,
  }, { sort: (i + 1) * 100 }),
);

packs.factions = factions.map((f, i) =>
  actorDoc("factions", "faction", f.name, {
    tier: f.tier,
    side: f.side,
    major: true,
    rapport: f.rapport,
    tokens: { value: 0, max: 2 },
    summary: f.summary,
    goals: f.goals,
    persons: f.persons,
    assets: f.assets,
    benefits: f.benefits,
    description: "",
  }, [], {
    img: factionArt(slug(f.name)) ?? ICONS.faction,
    sort: (i + 1) * 100,
    linked: true,
  }),
);

packs.npcs = npcs.map((n, i) => {
  const npcId = makeId("npcs", "npc", n.name);
  const items = n.items.map((name, j) => {
    const g = gearByName[name];
    if (!g) throw new Error(`NPC ${n.name}: unknown item ${name}`);
    return itemDoc("npcs", "gear", g.name, gearSystem(g), { sort: (j + 1) * 100, img: gearIcon(g), parent: npcId });
  });
  return actorDoc("npcs", "npc", n.name, {
    faction: n.faction,
    tier: n.tier,
    health: { value: 0, max: n.health },
    armor: n.armor,
    inventorySize: n.inventory,
    abilities: n.abilities ?? "",
    kind: n.kind,
    description: `<p>${n.description}</p>`,
  }, items, {
    img: npcArt(slug(n.name)) ?? ICONS.npc,
    token: npcArt(slug(n.name), "-token") ?? ICONS.npcToken,
    sort: (i + 1) * 100,
    disposition: -1,
  });
});

await rm(SOURCE, { recursive: true, force: true });

for (const [pack, docs] of Object.entries(packs)) {
  const dir = path.join(SOURCE, pack);
  await mkdir(dir, { recursive: true });
  const seen = new Set();
  const files = new Set();
  for (const doc of docs) {
    if (seen.has(doc._id)) throw new Error(`Duplicate id in ${pack}: ${doc.name}`);
    seen.add(doc._id);
    const file = (doc._key?.startsWith("!folders!") ? "_folder-" : "") + slug(doc.name);
    if (files.has(file)) throw new Error(`Duplicate file name in ${pack}: ${doc.name}`);
    files.add(file);
    await writeFile(path.join(dir, `${file}.json`), JSON.stringify(doc, null, 2));
  }
  console.log(`${pack}: ${docs.length} documents`);
}

if (sourceOnly) process.exit(0);

for (const pack of Object.keys(packs)) {
  if (only && !only.includes(pack)) continue;
  const dest = path.join(PACKS, pack);
  await rm(dest, { recursive: true, force: true });
  await compilePack(path.join(SOURCE, pack), dest, { log: false });
  console.log(`compiled ${pack}`);
}
