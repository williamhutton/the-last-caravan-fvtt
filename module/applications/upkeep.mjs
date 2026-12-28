import { TLC } from "../helpers/config.mjs";
import { postCard } from "../helpers/chat.mjs";

const { DialogV2 } = foundry.applications.api;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const loc = (k) => game.i18n.localize(k);

const UPKEEP_REMINDERS = {
  "Great CDs": "TLC.Upkeep.Remind.GreatCDs",
  "Built-in Camper": "TLC.Upkeep.Remind.Camper",
  "Broken Window": "TLC.Upkeep.Remind.BrokenWindow",
};

export async function upkeep(vehicle) {
  const sys = vehicle.system;
  const detour = Object.entries(TLC.noise.detour)
    .map(([v, label]) => `<option value="${v}">${v} — ${esc(loc(label))}</option>`)
    .join("");
  const canAdvance = sys.region.wayOutDone;
  const content = `
    <div class="tlc upkeep-form">
      <h4>1. ${loc("TLC.Upkeep.Noise")}</h4>
      <div class="form-group"><label>${loc("TLC.Upkeep.DetourNoise")}</label><select name="detourNoise">${detour}</select></div>
      <div class="form-group"><label>${loc("TLC.Region.NoiseIncrease")}</label><input type="number" name="regionNoise" value="${sys.region.noiseIncrease}" min="0" /></div>
      <h4>2. ${loc("TLC.Upkeep.Fuel")}</h4>
      <div class="form-group"><label>${game.i18n.format("TLC.Upkeep.FuelSpend", { have: sys.fuel.value })}</label><input type="number" name="fuel" value="${sys.fuelBurn}" min="0" /></div>
      <div class="form-group"><label>${loc("TLC.Upkeep.Advance")}</label><input type="checkbox" name="advance" ${canAdvance ? "checked" : "disabled"} /></div>
      <div class="form-group"><label>${loc("TLC.Upkeep.NextRegion")}</label><input type="text" name="nextRegion" value="" ${canAdvance ? "" : "disabled"} /></div>
      ${canAdvance ? "" : `<p class="hint">${loc("TLC.Upkeep.NoWayOut")}</p>`}
      <h4>3. ${loc("TLC.Upkeep.Supply")}</h4>
      <div class="form-group"><label>${game.i18n.format("TLC.Upkeep.SupplySpend", { have: sys.supply.value, passengers: sys.passengerCount })}</label><input type="number" name="supply" value="${sys.supplyNeed}" min="0" /></div>
      <h4>4. ${loc("TLC.Upkeep.Worsen")}</h4>
      <div class="form-group"><label>${loc("TLC.Upkeep.ApplyWorsen")}</label><input type="checkbox" name="worsen" checked /></div>
    </div>`;

  const data = await DialogV2.prompt({
    window: { title: `${loc("TLC.Upkeep.Title")}: ${vehicle.name}` },
    position: { width: 520 },
    content,
    ok: {
      label: loc("TLC.Upkeep.Run"),
      icon: "fas fa-gas-pump",
      callback: (e, b) => new foundry.applications.ux.FormDataExtended(b.form).object,
    },
    rejectClose: false,
  });
  if (!data) return;

  const lines = [];
  const updates = {};
  const crew = sys.crewActors;

  const added = (Number(data.detourNoise) || 0) + (Number(data.regionNoise) || 0);
  let noise = Math.min(sys.noise.max, sys.noise.value + added);
  lines.push(game.i18n.format("TLC.Upkeep.NoiseResult", { n: added, total: noise }));

  const burn = Math.max(0, Number(data.fuel) || 0);
  if (sys.fuel.value >= burn) {
    updates["system.fuel.value"] = sys.fuel.value - burn;
    lines.push(game.i18n.format("TLC.Upkeep.FuelResult", { n: burn, left: sys.fuel.value - burn }));
  } else {
    lines.push(`<b>${game.i18n.format("TLC.Upkeep.FuelShort", { n: burn, have: sys.fuel.value })}</b>`);
  }
  if (data.advance && canAdvance) {
    const regions = [...sys.regions];
    if (sys.region.name) regions.push({ name: sys.region.name, done: true });
    updates["system.regions"] = regions;
    updates["system.region"] = { name: data.nextRegion ?? "", noiseIncrease: 0, wayOut: "", wayOutDone: false, extraDetours: 0 };
    noise = 0;
    lines.push(`<b>${loc("TLC.Upkeep.Advanced")}</b> ${loc("TLC.Advance.Choices")}`);
    for (const a of crew) if (a.isOwner) await a.resetUses("region");
  }
  updates["system.noise.value"] = noise;

  const need = Math.max(0, Number(data.supply) || 0);
  let hungerHarm = 0;
  if (sys.supply.value >= need) {
    updates["system.supply.value"] = sys.supply.value - need;
    updates["system.hunger"] = 0;
    lines.push(game.i18n.format("TLC.Upkeep.SupplyResult", { n: need, left: sys.supply.value - need }));
  } else {
    const hunger = sys.hunger + 1;
    hungerHarm = hunger;
    updates["system.supply.value"] = 0;
    updates["system.hunger"] = hunger;
    lines.push(`<b>${game.i18n.format("TLC.Upkeep.Hungry", { n: hunger })}</b>`);
  }

  updates["system.travel.used"] = 0;
  updates["system.travel.extra"] = 0;
  updates["system.travel.passengerDice"] = 0;
  await vehicle.update(updates);

  for (const actor of crew) {
    if (!actor.isOwner) {
      lines.push(`${esc(actor.name)}: ${loc("TLC.Upkeep.NotOwner")}`);
      continue;
    }
    const notes = [];
    const tp = actor.system.harm.turningPoint;
    const start = actor.system.harm.value;
    if (hungerHarm) {
      await actor.takeHarm(hungerHarm, { tlcNoPrompt: true });
      notes.push(game.i18n.format("TLC.Upkeep.HungerHarm", { n: hungerHarm }));
    }
    if (data.worsen && actor.system.harm.worsening && !actor.system.harm.dead) {
      await actor.takeHarm(1, { tlcNoPrompt: true });
      notes.push(loc("TLC.Upkeep.Worsened"));
    }
    const end = actor.system.harm.value;
    if (start <= tp && end > tp && !actor.system.harm.dead) notes.push(`<b>${loc("TLC.Upkeep.CrossedTurningPoint")}</b>`);
    if (actor.system.harm.dead && start < actor.system.harm.max) notes.push(`<b>${loc("TLC.Harm.DeadTitle")}</b>`);
    await actor.resetUses("travel");
    if (notes.length) lines.push(`${esc(actor.name)}: ${notes.join(", ")}`);
  }

  for (const item of vehicle.items) {
    const key = UPKEEP_REMINDERS[item.name];
    if (key) lines.push(`<i class="fas fa-circle-info"></i> ${loc(key)}`);
  }
  if (sys.region.wayOutDone && !data.advance) lines.push(loc("TLC.Upkeep.ExtraDetourNoise"));

  await postCard({
    title: vehicle.name,
    subtitle: loc("TLC.Upkeep.Title"),
    outcome: { label: loc("TLC.Upkeep.Done") },
    lines,
    css: "neutral",
  }, { actor: vehicle });
}
