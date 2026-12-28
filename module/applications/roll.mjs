import { TLC } from "../helpers/config.mjs";
import { postCard, rollDice, readGambit, ticksFor, dieClass, localizeOutcome } from "../helpers/chat.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export function clockTargets(actor) {
  const targets = [];
  const push = (value, label, group) => targets.push({ value, label, group });
  const travelerGroup = game.i18n.localize("TLC.Roll.Clock.Personal");
  const vehicleGroup = game.i18n.localize("TYPES.Actor.vehicle");
  const worldGroup = game.i18n.localize("TLC.Roll.Clock.World");

  const travelers = new Set();
  if (actor?.type === "traveler") travelers.add(actor);
  for (const a of game.actors) if (a.type === "traveler" && a.isOwner) travelers.add(a);
  for (const t of travelers) {
    t.system.clocks.forEach((c, i) => push(`own:${t.id}:${i}`, `${t.name}: ${c.name} (${c.value}/${c.max})`, travelerGroup));
  }

  const vehicles = new Set();
  const linked = actor?.type === "traveler" ? actor.system.vehicleActor : actor?.type === "vehicle" ? actor : null;
  if (linked) vehicles.add(linked);
  for (const a of game.actors) if (a.type === "vehicle" && a.isOwner) vehicles.add(a);
  for (const v of vehicles) {
    push(`vehicle:${v.id}:repair`, `${v.name}: ${game.i18n.localize("TLC.Vehicle.Repair")} (${v.system.repair.value}/${v.system.repair.max})`, vehicleGroup);
    push(`vehicle:${v.id}:modification`, `${v.name}: ${game.i18n.localize("TLC.Vehicle.Modification")} (${v.system.modification.value}/${v.system.modification.max})`, vehicleGroup);
  }

  for (const a of game.actors) {
    if (a.type === "clock" && a.isOwner) push(`clock:${a.id}`, `${a.name} (${a.system.progress.value}/${a.system.progress.max})`, worldGroup);
  }
  return targets;
}

export default class TlcRollerApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "tlc-roller-{id}",
    classes: ["tlc", "tlc-roller"],
    tag: "form",
    window: { icon: "fas fa-dice" },
    position: { width: 460 },
    form: {
      handler: TlcRollerApp.#onSubmit,
      closeOnSubmit: true,
    },
  };

  static PARTS = {
    form: { template: "systems/tlc/templates/apps/roll-dialog.hbs" },
  };

  constructor(options = {}) {
    super(options);
    let actor =
      options.actor ??
      game.user.character ??
      (canvas.ready ? canvas.tokens.controlled[0]?.actor : null) ??
      null;
    if (actor?.type === "vehicle") {
      const own = game.user.character;
      actor = own?.type === "traveler" ? own : (actor.system.crewActors.find((a) => a.isOwner) ?? actor);
    }
    this.actor = actor;
  }

  get title() {
    return this.actor
      ? `${game.i18n.localize("TLC.Roll.Title")}: ${this.actor.name}`
      : game.i18n.localize("TLC.Roll.Title");
  }

  get traveler() {
    return this.actor?.type === "traveler" ? this.actor : null;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const o = this.options;
    const traveler = this.traveler;
    const type = o.type ?? "gambit";

    context.actor = this.actor;
    context.traveler = traveler;
    context.type = type;
    context.types = Object.entries(TLC.rollTypes).map(([value, label]) => ({
      value,
      label: game.i18n.localize(label),
      selected: value === type,
    }));

    const keys = traveler ? traveler.system.gambitKeys : Object.keys(TLC.gambits);
    const selectedGambit = o.gambit ?? keys[0];
    context.gambits = keys.map((key) => ({
      key,
      label: game.i18n.localize(TLC.gambits[key]),
      dots: traveler?.system.gambits[key]?.value ?? 0,
      selected: key === selectedGambit,
    }));
    context.dice = (traveler?.system.gambits[selectedGambit]?.value ?? Number(o.dice)) || 0;
    context.heroism = traveler?.system.heroism.value ?? 0;
    context.undaunted = traveler?.system.status === "undaunted";
    context.shattered = traveler?.system.status === "shattered";

    const vehicle = traveler?.system.vehicleActor;
    context.passengers = (vehicle?.system.passengers ?? []).map((p, i) => ({ index: i, name: p.name || `#${i + 1}` }));
    context.passengerLeft = vehicle ? Math.max(0, vehicle.system.passengerCount - vehicle.system.travel.passengerDice) : 0;

    context.weapons = (traveler ?? this.actor)?.items
      ?.filter((i) => i.type === "gear" && i.system.harm > 0)
      .map((i) => ({
        id: i.id,
        label: `${i.name} — ${game.i18n.format("TLC.Gear.HarmN", { n: i.system.harm })}${i.system.unlimited ? "" : ` (${i.system.uses.left}/${i.system.uses.max})`}`,
        selected: i.id === o.itemId,
        depleted: i.system.depleted,
      })) ?? [];

    context.targets = clockTargets(this.actor).map((t) => ({ ...t, selected: t.value === o.target }));
    context.tier = Number(o.tier) || this.actor?.system?.tier || 1;
    context.note = o.note ?? "";
    context.maxHarmHeroism = TLC.heroism.maxHarmPerRoll;
    return context;
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const form = this.element;
    const sync = () => {
      const type = form.querySelector("[name=type]").value;
      for (const block of form.querySelectorAll("[data-types]")) {
        block.classList.toggle("active", block.dataset.types.split(",").includes(type));
      }
      this._summary();
    };
    form.querySelector("[name=type]").addEventListener("change", sync);
    form.querySelector("[name=gambit]")?.addEventListener("change", (ev) => {
      const dots = this.traveler?.system.gambits[ev.currentTarget.value]?.value ?? 0;
      form.querySelector("[name=dice]").value = dots;
      this._summary();
    });
    form.addEventListener("input", () => this._summary());
    form.addEventListener("change", () => this._summary());
    sync();
  }

  _formData() {
    const fd = new foundry.applications.ux.FormDataExtended(this.element).object;
    const n = (k) => Math.max(0, Number(fd[k]) || 0);
    return {
      type: fd.type,
      gambit: fd.gambit,
      dice: n("dice"),
      heroism: n("heroism"),
      bonus: Number(fd.bonus) || 0,
      undaunted: Boolean(fd.undaunted),
      passenger: fd.passenger === "" || fd.passenger === undefined ? null : Number(fd.passenger),
      weapon: fd.weapon,
      extraHarm: Math.min(TLC.heroism.maxHarmPerRoll, n("extraHarm")),
      markUse: Boolean(fd.markUse),
      target: fd.target,
      applyTicks: Boolean(fd.applyTicks),
      tier: n("tier"),
      poolA: n("poolA"),
      poolB: n("poolB"),
      labelA: fd.labelA,
      labelB: fd.labelB,
      note: fd.note ?? "",
    };
  }

  _pool(data) {
    return Math.max(0, data.dice + data.heroism + data.bonus + (data.undaunted ? 1 : 0) + (data.passenger !== null ? 1 : 0));
  }

  _summary() {
    const el = this.element.querySelector(".roll-summary-dice");
    if (!el) return;
    const data = this._formData();
    let text;
    if (["gambit", "attack", "clock"].includes(data.type)) {
      const pool = this._pool(data);
      text = pool > 0 ? `${pool}d6` : game.i18n.localize("TLC.Roll.ZeroDice");
    } else if (data.type === "turningPoint") text = "1d6";
    else if (data.type === "resist") text = `${data.tier}d6`;
    else if (data.type === "clash") text = `${data.poolA}d6 vs ${data.poolB}d6`;
    else text = `${data.dice}d6`;
    el.textContent = text;
  }

  static async #onSubmit(event, form, formData) {
    const data = this._formData();
    switch (data.type) {
      case "turningPoint":
        if (!this.traveler) return ui.notifications.warn(game.i18n.localize("TLC.Roll.NeedTraveler"));
        return this.traveler.rollTurningPoint();
      case "resist":
        return this._rollResist(data);
      case "clash":
        return this._rollClash(data);
      case "dice":
        return this._rollPlain(data);
      default:
        return this._rollGambit(data);
    }
  }

  async _rollGambit(data) {
    const traveler = this.traveler;
    const isAttack = data.type === "attack";
    const isClock = data.type === "clock";
    let weapon = null;

    if (isAttack) {
      weapon = (traveler ?? this.actor)?.items.get(data.weapon) ?? null;
      if (!weapon) return ui.notifications.warn(game.i18n.localize("TLC.Roll.Attack.NoWeapon"));
      if (data.markUse && weapon.system.depleted) {
        return ui.notifications.warn(game.i18n.format("TLC.Roll.Attack.Depleted", { name: weapon.name }));
      }
    }

    if (traveler && data.heroism + data.extraHarm > traveler.system.heroism.value) {
      return ui.notifications.warn(game.i18n.format("TLC.Heroism.NotEnough", { name: traveler.name }));
    }
    if (traveler && data.heroism > 0) {
      await traveler.spendHeroism(data.heroism, "", { chat: false });
    }

    const vehicle = traveler?.system.vehicleActor;
    let passengerName = "";
    if (data.passenger !== null && vehicle) {
      passengerName = vehicle.system.passengers[data.passenger]?.name ?? "";
      await vehicle.update({ "system.travel.passengerDice": vehicle.system.travel.passengerDice + 1 });
    }

    const pool = this._pool(data);
    const zero = pool === 0;
    const mainCount = zero ? 2 : pool - (data.passenger !== null ? 1 : 0);
    const rolls = [];
    const main = await rollDice(mainCount);
    rolls.push(main.roll);
    let results = [...main.results];
    let passengerDie = null;
    if (!zero && data.passenger !== null) {
      const p = await rollDice(1);
      rolls.push(p.roll);
      passengerDie = p.results[0];
      results.push(passengerDie);
    }

    const read = readGambit(results, { zero });
    const keptIndex = results.indexOf(read.top);
    const dice = results.map((r, i) => ({
      result: r,
      css: dieClass(r, { kept: i === keptIndex, extra: passengerDie !== null && i === results.length - 1 ? "passenger" : "" }),
    }));

    const gambitLabel = data.gambit ? game.i18n.localize(TLC.gambits[data.gambit]) : "";
    const lines = [];
    if (data.note) lines.push(`<em>${foundry.utils.escapeHTML(data.note)}</em>`);
    if (zero) lines.push(game.i18n.localize("TLC.Roll.ZeroDiceNote"));
    if (data.heroism) lines.push(game.i18n.format("TLC.Roll.HeroismDice", { n: data.heroism }));
    if (data.undaunted) lines.push(game.i18n.localize("TLC.Roll.UndauntedDie"));
    if (passengerDie !== null) {
      lines.push(game.i18n.format(passengerDie === 1 ? "TLC.Roll.PassengerHurt" : "TLC.Roll.PassengerHelps", { name: passengerName || game.i18n.localize("TLC.Vehicle.Passenger") }));
    }

    const outcome = localizeOutcome(read.outcome);
    const hit = read.outcome !== "bad";

    if (isAttack) {
      if (data.markUse && !weapon.system.unlimited) {
        const spent = weapon.system.uses.spent + 1;
        await weapon.update({ "system.uses.spent": spent });
        if (spent >= weapon.system.uses.max) {
          lines.push(game.i18n.format(weapon.system.refill === "expended" ? "TLC.Gear.Destroyed" : "TLC.Gear.OutOfUses", { name: weapon.name }));
        }
      }
      if (hit) {
        let harm = weapon.system.harm * (read.outcome === "critical" ? 2 : 1);
        let extra = 0;
        if (traveler && data.extraHarm > 0) {
          const ok = await traveler.spendHeroism(data.extraHarm, "", { chat: false });
          if (ok) extra = data.extraHarm;
        }
        harm += extra;
        lines.unshift(`<span class="harm-dealt">${game.i18n.format("TLC.Roll.Attack.Deals", { n: harm })}</span>${read.outcome === "critical" ? ` ${game.i18n.localize("TLC.Roll.Attack.CritDouble")}` : ""}${extra ? ` ${game.i18n.format("TLC.Roll.Attack.ExtraHarm", { n: extra })}` : ""}`);
      } else {
        lines.unshift(game.i18n.localize("TLC.Roll.Attack.Miss"));
      }
      if (weapon.system.traits) lines.push(`${game.i18n.localize("TLC.Gear.Traits")}: ${weapon.system.traits}`);
    }

    if (isClock) {
      const ticks = ticksFor(read.outcome);
      if (data.applyTicks && data.target && ticks > 0) {
        const res = await getDocumentClass("Actor").tickTarget(data.target, ticks);
        if (res) {
          lines.unshift(game.i18n.format("TLC.Roll.Clock.Applied", { n: ticks, name: res.name, value: res.value, max: res.max }));
          if (res.note) lines.push(res.note);
        }
      } else {
        lines.unshift(game.i18n.format("TLC.Roll.Clock.Ticks", { n: ticks }));
      }
    }

    await postCard({
      title: this.actor?.name ?? game.i18n.localize("TLC.Roll.Title"),
      subtitle: [game.i18n.localize(TLC.rollTypes[data.type]), gambitLabel, weapon?.name].filter(Boolean).join(" · "),
      dice,
      outcome,
      lines,
      css: read.outcome,
    }, { actor: this.actor, rolls });
  }

  async _rollResist(data) {
    const n = Math.max(1, data.tier);
    const { roll, results } = await rollDice(n);
    const resisted = results.includes(6);
    await postCard({
      title: this.actor?.name ?? game.i18n.localize("TLC.Roll.Title"),
      subtitle: `${game.i18n.localize("TLC.Roll.Type.resist")} · ${game.i18n.format("TLC.Roll.TierN", { n })}`,
      dice: results.map((r) => ({ result: r, css: dieClass(r, { kept: r === 6 }) })),
      outcome: { label: game.i18n.localize(resisted ? "TLC.Roll.Resist.Ignored" : "TLC.Roll.Resist.Affected") },
      lines: [data.note ? `<em>${foundry.utils.escapeHTML(data.note)}</em>` : "", game.i18n.localize("TLC.Roll.Resist.Hint")].filter(Boolean),
      css: resisted ? "bad" : "success",
    }, { actor: this.actor, rolls: [roll] });
  }

  async _rollClash(data) {
    const a = await rollDice(data.poolA);
    const b = await rollDice(data.poolB);
    const count = (rs) => ({ hits: rs.filter((r) => r >= 4).length, sixes: rs.filter((r) => r === 6).length });
    const ca = count(a.results);
    const cb = count(b.results);
    const nameA = data.labelA || game.i18n.localize("TLC.Roll.Clash.SideA");
    const nameB = data.labelB || game.i18n.localize("TLC.Roll.Clash.SideB");
    let winner = null;
    if (ca.hits !== cb.hits) winner = ca.hits > cb.hits ? nameA : nameB;
    else if (ca.sixes !== cb.sixes) winner = ca.sixes > cb.sixes ? nameA : nameB;
    const dice = [
      ...a.results.map((r) => ({ result: r, css: dieClass(r, { kept: r >= 4 }), label: nameA })),
      ...b.results.map((r) => ({ result: r, css: dieClass(r, { kept: r >= 4, extra: "side-b" }), label: nameB })),
    ];
    await postCard({
      title: game.i18n.localize("TLC.Roll.Type.clash"),
      subtitle: `${nameA} vs ${nameB}`,
      dice,
      outcome: {
        label: winner ? game.i18n.format("TLC.Roll.Clash.Wins", { name: winner }) : game.i18n.localize("TLC.Roll.Clash.Tie"),
      },
      lines: [
        `${nameA}: ${game.i18n.format("TLC.Roll.Clash.Count", ca)}`,
        `${nameB}: ${game.i18n.format("TLC.Roll.Clash.Count", cb)}`,
        data.note ? `<em>${foundry.utils.escapeHTML(data.note)}</em>` : "",
      ].filter(Boolean),
      css: winner ? "neutral" : "trouble",
    }, { actor: null, rolls: [a.roll, b.roll] });
  }

  async _rollPlain(data) {
    const n = Math.max(1, data.dice);
    const { roll, results } = await rollDice(n);
    await postCard({
      title: this.actor?.name ?? game.i18n.localize("TLC.Roll.Title"),
      subtitle: `${n}d6`,
      dice: results.map((r) => ({ result: r, css: dieClass(r) })),
      lines: [data.note ? `<em>${foundry.utils.escapeHTML(data.note)}</em>` : ""].filter(Boolean),
      css: "neutral",
    }, { actor: this.actor, rolls: [roll] });
  }
}
