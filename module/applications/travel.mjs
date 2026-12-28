import { TLC } from "../helpers/config.mjs";
import { postCard, rollDice, readGambit, ticksFor, dieClass } from "../helpers/chat.mjs";
import { clockTargets } from "./roll.mjs";

const { DialogV2 } = foundry.applications.api;
const FDE = () => foundry.applications.ux.FormDataExtended;

const ACTIONS = {
  lieLow: { max: 2, gambit: "sneak" },
  resupply: { max: 3, gambit: "search" },
  project: { max: 2, gambit: "science" },
  vehicle: { max: 1, gambit: "rig" },
};

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const loc = (k) => game.i18n.localize(k);

async function promptForm(title, content, label) {
  return DialogV2.prompt({
    window: { title },
    position: { width: 560 },
    content,
    ok: {
      label,
      icon: "fas fa-dice",
      callback: (event, button) => foundry.utils.expandObject(new (FDE())(button.form).object),
    },
    rejectClose: false,
  });
}

function crewRow(actor, index, gambit, passengersLeft, checked) {
  const keys = actor.system.gambitKeys;
  const preferred = keys.includes(gambit) ? gambit : keys[0];
  const options = keys
    .map((k) => `<option value="${k}" ${k === preferred ? "selected" : ""}>${esc(loc(TLC.gambits[k]))} (${actor.system.gambits[k].value})</option>`)
    .join("");
  return `
    <div class="travel-row">
      <label class="travel-who"><input type="checkbox" name="rows.${index}.on" ${checked ? "checked" : ""} /> ${esc(actor.name)}</label>
      <input type="hidden" name="rows.${index}.id" value="${actor.id}" />
      <select name="rows.${index}.gambit">${options}</select>
      <label class="travel-small" data-tooltip="${esc(loc("TLC.Roll.HeroismHint"))}"><i class="fas fa-star"></i>
        <input type="number" name="rows.${index}.heroism" value="0" min="0" max="${actor.system.heroism.value}" /></label>
      ${passengersLeft > 0 ? `<label class="travel-small" data-tooltip="${esc(loc("TLC.Roll.PassengerHint"))}"><i class="fas fa-user-plus"></i>
        <input type="checkbox" name="rows.${index}.passenger" /></label>` : ""}
    </div>`;
}

export async function travelAction(vehicle, action) {
  const sys = vehicle.system;
  if (sys.travel.left <= 0) {
    return ui.notifications.warn(loc("TLC.Travel.NoActions"));
  }
  const crew = sys.crewActors;
  if (!crew.length) return ui.notifications.warn(loc("TLC.Travel.NoCrew"));
  if (action === "recover") return recover(vehicle, crew);

  const cfg = ACTIONS[action];
  const passengersLeft = Math.max(0, sys.passengerCount - sys.travel.passengerDice);
  const rows = crew.map((a, i) => crewRow(a, i, cfg.gambit, passengersLeft, i < cfg.max)).join("");

  let extra = "";
  if (action === "resupply") {
    extra = `<div class="form-group"><label>${loc("TLC.Travel.ResupplyGain")}</label>
      <select name="gain"><option value="supply">${loc("TLC.Vehicle.Supply")}</option><option value="fuel">${loc("TLC.Vehicle.Fuel")}</option></select></div>`;
  } else if (action === "project" || action === "vehicle") {
    const targets = clockTargets(vehicle).filter((t) => action === "project" || t.value.startsWith(`vehicle:${vehicle.id}:`));
    const opts = targets.map((t) => `<option value="${esc(t.value)}">${esc(t.label)}</option>`).join("");
    extra = `<div class="form-group"><label>${loc("TLC.Roll.Clock.Target")}</label>
      <select name="target"><option value="">${loc("TLC.Roll.Clock.None")}</option>${opts}</select></div>`;
    if (action === "vehicle") {
      extra += `<p class="hint">${loc("TLC.Travel.VehicleHint")}</p>`;
    }
  }

  const content = `
    <div class="tlc travel-form">
      <p class="hint">${loc(`TLC.Travel.Hint.${action}`)}</p>
      <p class="hint">${game.i18n.format("TLC.Travel.MaxRollers", { n: cfg.max })}</p>
      ${rows}
      ${extra}
    </div>`;
  const result = await promptForm(loc(TLC.travelActions[action]), content, loc("TLC.Roll.Roll"));
  if (!result) return;

  const picked = Object.values(result.rows ?? {}).filter((r) => r.on).slice(0, cfg.max);
  if (!picked.length) return ui.notifications.warn(loc("TLC.Travel.NoneSelected"));

  const rolls = [];
  const groups = [];
  let sixesTotal = 0;
  let travelersWithSix = 0;
  let ticks = 0;
  let anySuccess = false;
  let passengerDiceUsed = 0;

  for (const row of picked) {
    const actor = game.actors.get(row.id);
    if (!actor) continue;
    const heroism = Math.min(Number(row.heroism) || 0, actor.system.heroism.value);
    if (heroism > 0) await actor.spendHeroism(heroism, "", { chat: false });
    const passenger = row.passenger && passengerDiceUsed + sys.travel.passengerDice < sys.passengerCount;
    if (passenger) passengerDiceUsed += 1;

    const pool = actor.system.gambits[row.gambit].value + heroism + actor.system.statusDice + (passenger ? 1 : 0);
    const zero = pool === 0;
    const { roll, results } = await rollDice(zero ? 2 : pool);
    rolls.push(roll);
    const read = readGambit(results, { zero });
    const sixes = results.filter((r) => r === 6).length;
    if (!zero) sixesTotal += sixes;
    if (!zero && sixes > 0) travelersWithSix += 1;
    ticks += ticksFor(read.outcome);
    if (read.outcome !== "bad") anySuccess = true;

    const notes = [loc(`TLC.Roll.Outcome.${read.outcome}`)];
    if (heroism) notes.push(game.i18n.format("TLC.Roll.HeroismDice", { n: heroism }));
    if (passenger) {
      const last = results[results.length - 1];
      notes.push(loc(last === 1 ? "TLC.Travel.PassengerHurt" : "TLC.Travel.PassengerHelped"));
    }
    if (zero) notes.push(loc("TLC.Roll.ZeroDiceNote"));
    groups.push({
      label: `${actor.name} — ${loc(TLC.gambits[row.gambit])}`,
      dice: results.map((r, i) => ({
        result: r,
        css: dieClass(r, { kept: r === read.top && i === results.indexOf(read.top), extra: passenger && i === results.length - 1 ? "passenger" : "" }),
      })),
      note: notes.join(" · "),
    });
  }

  const updates = {
    "system.travel.used": sys.travel.used + 1,
    "system.travel.passengerDice": sys.travel.passengerDice + passengerDiceUsed,
  };
  const lines = [];
  if (action === "lieLow") {
    const removed = Math.min(travelersWithSix, sys.noise.value);
    updates["system.noise.value"] = sys.noise.value - removed;
    lines.push(game.i18n.format("TLC.Travel.LieLowResult", { n: removed }));
  } else if (action === "resupply") {
    const key = result.gain === "fuel" ? "fuel" : "supply";
    const track = sys[key];
    const gained = Math.min(sixesTotal, track.max - track.value);
    updates[`system.${key}.value`] = track.value + gained;
    lines.push(game.i18n.format("TLC.Travel.ResupplyResult", { n: gained, what: loc(key === "fuel" ? "TLC.Vehicle.Fuel" : "TLC.Vehicle.Supply") }));
    if (gained < sixesTotal) lines.push(loc("TLC.Travel.ResupplyCapped"));
  }
  await vehicle.update(updates);

  if (action === "project" || action === "vehicle") {
    if (action === "project" && !anySuccess) ticks = 1;
    if (result.target && ticks > 0) {
      const res = await getDocumentClass("Actor").tickTarget(result.target, ticks);
      if (res) {
        lines.push(game.i18n.format("TLC.Roll.Clock.Applied", { n: ticks, name: res.name, value: res.value, max: res.max }));
        if (res.note) lines.push(res.note);
      }
    } else {
      lines.push(game.i18n.format("TLC.Roll.Clock.Ticks", { n: ticks }));
    }
    if (action === "project" && !anySuccess) lines.push(loc("TLC.Travel.ProjectFailTick"));
  }

  await postCard({
    title: vehicle.name,
    subtitle: `${loc("TLC.Travel.Phase")} · ${loc(TLC.travelActions[action])}`,
    groups,
    lines,
    css: "neutral",
  }, { actor: vehicle, rolls });
}

async function recover(vehicle, crew) {
  const caretaker = crew.some((a) => a.items.some((i) => i.type === "ability" && i.system.active && i.system.key === "caretaker"));
  const options = crew
    .map((a) => `<option value="${a.id}">${esc(a.name)} (${a.system.harm.value}/${a.system.harm.max})</option>`)
    .join("");
  const content = `
    <div class="tlc travel-form">
      <p class="hint">${loc("TLC.Travel.Hint.recover")}</p>
      <div class="form-group"><label>${loc("TLC.Travel.RecoverWho")}</label><select name="who">${options}</select></div>
      <div class="form-group"><label>${loc("TLC.Travel.Caretaker")}</label><input type="checkbox" name="caretaker" ${caretaker ? "checked" : ""} /></div>
    </div>`;
  const result = await promptForm(loc("TLC.Travel.Action.recover"), content, loc("TLC.Travel.Action.recover"));
  if (!result) return;
  const actor = game.actors.get(result.who);
  if (!actor) return;
  const amount = 2 + (result.caretaker ? 1 : 0);
  const before = actor.system.harm.value;
  await actor.healHarm(amount);
  await vehicle.update({ "system.travel.used": vehicle.system.travel.used + 1 });
  await postCard({
    title: vehicle.name,
    subtitle: `${loc("TLC.Travel.Phase")} · ${loc("TLC.Travel.Action.recover")}`,
    outcome: { label: game.i18n.format("TLC.Travel.Recovered", { name: actor.name, n: before - actor.system.harm.value }) },
    lines: result.caretaker ? [loc("TLC.Travel.CaretakerNote")] : [],
    css: "success",
  }, { actor: vehicle });
}

export async function buyExtraAction(vehicle) {
  const sys = vehicle.system;
  const content = `<div class="tlc travel-form"><p class="hint">${loc("TLC.Travel.ExtraHint")}</p>
    <div class="form-group"><label>${loc("TLC.Travel.Pay")}</label>
    <select name="pay"><option value="supply">${loc("TLC.Vehicle.Supply")} (${sys.supply.value})</option><option value="fuel">${loc("TLC.Vehicle.Fuel")} (${sys.fuel.value})</option></select></div></div>`;
  const result = await DialogV2.prompt({
    window: { title: loc("TLC.Travel.Extra") },
    content,
    ok: { label: loc("TLC.Travel.Extra"), callback: (e, b) => new (FDE())(b.form).object },
    rejectClose: false,
  });
  if (!result) return;
  const key = result.pay === "fuel" ? "fuel" : "supply";
  if (sys[key].value < 1) return ui.notifications.warn(game.i18n.format("TLC.Travel.CantPay", { what: loc(key === "fuel" ? "TLC.Vehicle.Fuel" : "TLC.Vehicle.Supply") }));
  await vehicle.update({
    [`system.${key}.value`]: sys[key].value - 1,
    "system.travel.extra": sys.travel.extra + 1,
  });
}
