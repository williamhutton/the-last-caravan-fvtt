import { TLC } from "../helpers/config.mjs";
import { postCard, rollDice, dieClass } from "../helpers/chat.mjs";
export default class TlcActor extends Actor {
  static CHARACTER_TYPES = ["traveler", "npc"];

  static ICONS = {
    traveler: "systems/tlc/ui/actors/character.svg",
    npc: "systems/tlc/ui/actors/character.svg",
    vehicle: "systems/tlc/ui/actors/vehicle.svg",
    faction: "systems/tlc/ui/actors/faction.svg",
  };

  static TOKENS = {
    traveler: "systems/tlc/ui/actors/character-token.svg",
    npc: "systems/tlc/ui/actors/character-token.svg",
    vehicle: "systems/tlc/ui/actors/vehicle.svg",
  };

  static getDefaultArtwork(actorData) {
    const artwork = super.getDefaultArtwork(actorData);
    const type = actorData?.type;
    if (this.ICONS[type]) artwork.img = this.ICONS[type];
    if (this.TOKENS[type]) artwork.texture = { src: this.TOKENS[type] };
    return artwork;
  }

  async _preCreate(data, options, user) {
    const allowed = await super._preCreate(data, options, user);
    if (allowed === false) return false;

    const prototypeToken = { actorLink: true, disposition: CONST.TOKEN_DISPOSITIONS.NEUTRAL };
    if (this.type === "traveler" || this.type === "vehicle") {
      prototypeToken.disposition = CONST.TOKEN_DISPOSITIONS.FRIENDLY;
    } else if (this.type === "npc") {
      prototypeToken.actorLink = false;
      prototypeToken.disposition = CONST.TOKEN_DISPOSITIONS.HOSTILE;
    } else if (this.type === "clock") {
      prototypeToken.displayName = CONST.TOKEN_DISPLAY_MODES.ALWAYS;
    }
    this.updateSource({ prototypeToken });
  }

  async _onCreate(data, options, userId) {
    super._onCreate(data, options, userId);
    if (game.user.id !== userId) return;
    if (this.type === "clock") this._setClockImage();
  }

  async _preUpdate(changed, options, user) {
    const allowed = await super._preUpdate(changed, options, user);
    if (allowed === false) return false;
    if (this.type === "traveler") {
      options.tlcBefore = {
        harm: this.system.harm.value,
        hardTruth: this.system.hardTruth.value,
      };
    }
  }

  _onUpdate(changed, options, userId) {
    super._onUpdate(changed, options, userId);
    if (game.user.id !== userId) return;

    if (this.type === "clock" && changed?.system?.progress !== undefined) {
      this._debouncedClockImage ??= foundry.utils.debounce(this._setClockImage.bind(this), 50);
      this._debouncedClockImage();
    }

    if (this.type === "traveler" && options.tlcBefore) this._checkThresholds(changed, options);
  }

  _checkThresholds(changed, options) {
    const before = options.tlcBefore;
    const harm = this.system.harm;
    const label = game.i18n.localize(TLC.trackLabels[harm.label]);

    if (changed?.system?.harm?.value !== undefined) {
      if (harm.value >= harm.max && before.harm < harm.max) {
        const key = harm.label === "fear" ? "TLC.Harm.FearFull" : "TLC.Harm.Dead";
        ui.notifications.warn(game.i18n.format(key, { name: this.name }));
        postCard({
          title: this.name,
          subtitle: label,
          outcome: { label: game.i18n.localize(key === "TLC.Harm.Dead" ? "TLC.Harm.DeadTitle" : "TLC.Harm.FearFullTitle") },
          lines: [game.i18n.format(key, { name: this.name })],
          css: "bad",
        }, { actor: this });
      } else if (harm.value > harm.turningPoint && before.harm <= harm.turningPoint && !options.tlcNoPrompt) {
        this._promptTurningPoint();
      }
    }

    if (changed?.system?.hardTruth?.value !== undefined && this.system.hardTruth.full && before.hardTruth < this.system.hardTruth.max) {
      ui.notifications.info(game.i18n.format("TLC.HardTruth.Full", { name: this.name }));
    }
  }

  async _promptTurningPoint() {
    const roll = await foundry.applications.api.DialogV2.confirm({
      window: { title: game.i18n.localize("TLC.TurningPoint.Title") },
      content: `<p>${game.i18n.format("TLC.TurningPoint.Prompt", { name: this.name })}</p>`,
      rejectClose: false,
    });
    if (roll) await this.rollTurningPoint();
  }

  _setClockImage() {
    const { value, max } = this.system.progress;
    const size = TLC.clockImageSizes.includes(max) ? max : null;
    if (!size) return;
    const img = `systems/tlc/ui/clocks/size-${size}/progress-${Math.min(value, size)}.svg`;
    if (this.img === img) return;
    this.update({ img, "prototypeToken.texture.src": img });
  }

  async addClock(data = {}) {
    if (!["traveler"].includes(this.type)) return;
    const clock = {
      name: data.name || game.i18n.localize("TLC.Clock.DefaultName"),
      value: 0,
      max: Math.max(1, Number(data.max) || 4),
      notes: data.notes ?? "",
    };
    await this.update({ "system.clocks": [...this.system.clocks, clock] });
  }

  static async tickTarget(target, delta) {
    if (!target) return null;
    const [kind, id, ...rest] = target.split(":");
    const actor = game.actors.get(id);
    if (!actor) return null;
    if (kind === "clock") {
      const p = actor.system.progress;
      const value = Math.clamp(p.value + delta, 0, p.max);
      await actor.update({ "system.progress.value": value });
      return { name: actor.name, value, max: p.max };
    }
    if (kind === "own") {
      const index = Number(rest[0]);
      const clocks = foundry.utils.deepClone(actor.system.clocks);
      const c = clocks[index];
      if (!c) return null;
      c.value = Math.clamp(c.value + delta, 0, c.max);
      await actor.update({ "system.clocks": clocks });
      return { name: c.name, value: c.value, max: c.max };
    }
    if (kind === "vehicle") {
      const key = rest[0];
      const track = actor.system[key];
      if (!track) return null;
      const value = Math.clamp(track.value + delta, 0, track.max);
      const result = { name: `${actor.name}: ${game.i18n.localize(`TLC.Vehicle.${key === "repair" ? "Repair" : "Modification"}`)}`, value, max: track.max };
      if (key === "repair" && value >= track.max) {
        await actor.update({
          "system.repair.value": 0,
          "system.wear.value": Math.max(0, actor.system.wear.value - 1),
        });
        result.note = game.i18n.localize("TLC.Vehicle.RepairDone");
      } else if (key === "modification" && value >= track.max) {
        await actor.update({ "system.modification.value": 0 });
        result.note = game.i18n.format("TLC.Vehicle.ModDone", { mod: actor.system.modification.target || "—" });
      } else {
        await actor.update({ [`system.${key}.value`]: value });
      }
      return result;
    }
    return null;
  }

  _onCreateDescendantDocuments(parent, collection, documents, data, options, userId) {
    super._onCreateDescendantDocuments(parent, collection, documents, data, options, userId);
    if (game.user.id !== userId || options?.tlcSkipImprint) return;
    if (this.type !== "traveler") return;
    const imprint = documents.find((d) => d.type === "imprint");
    if (imprint) this._applyImprint(imprint, { keepDots: Boolean(options?.tlcKeepDots) });
  }

  async _applyImprint(imprint, { keepDots = false } = {}) {
    const old = this.items.filter((i) => i.type === "imprint" && i.id !== imprint.id);
    const gambits = Object.fromEntries(Object.entries(this.system.gambits).map(([k, g]) => [k, g.value]));
    if (!keepDots) {
      for (const prev of old) {
        for (const [key, dots] of Object.entries(prev.system.gambits ?? {})) {
          if (key in gambits) gambits[key] = Math.max(0, gambits[key] - dots);
        }
      }
    }
    if (old.length) await this._removeImprintItems(old);

    const sys = imprint.system;
    const toCreate = [];
    for (const link of sys.abilities ?? []) {
      let source = null;
      try {
        source = await fromUuid(link.uuid);
      } catch (err) {
        console.warn(`The Last Caravan | Could not load ${link.name}`, err);
      }
      if (!source) {
        ui.notifications.warn(game.i18n.format("TLC.Errors.LinkMissing", { name: link.name }));
        continue;
      }
      if (this.items.some((i) => i.type === source.type && i.name === source.name)) continue;
      const data = source.toObject();
      data.system.active = false;
      toCreate.push(data);
    }
    if (toCreate.length) await this.createEmbeddedDocuments("Item", toCreate, { tlcSkipImprint: true });

    const updates = {
      "system.imprint": imprint.id,
      "system.gambitSet": sys.gambitSet,
      "system.harm.max": sys.harmMax,
      "system.harm.turningPoint": sys.turningPoint,
      "system.harm.label": sys.trackLabel,
      "system.hardTruth.enabled": sys.hardTruth,
      "system.inventory.base": sys.inventoryBase,
      "system.inventory.slots": sys.inventorySlots,
    };
    for (const [key, current] of Object.entries(gambits)) {
      const value = Math.max(current, sys.gambits[key] ?? 0);
      if (value !== this.system.gambits[key].value) updates[`system.gambits.${key}.value`] = value;
    }
    if (!old.length && this.system.heroism.value < sys.startingHeroism) {
      updates["system.heroism.value"] = sys.startingHeroism;
    }
    Object.assign(updates, this._imprintArtUpdates(imprint.img, sys.token));
    await this.update(updates);
  }

  static _isStockArt(src) {
    return (
      !src ||
      [TlcActor.ICONS.traveler, TlcActor.TOKENS.traveler, CONST.DEFAULT_TOKEN, Actor.DEFAULT_ICON].includes(src) ||
      src.startsWith("systems/tlc/ui/imprints/")
    );
  }

  _imprintArtUpdates(img, token) {
    const updates = {};
    const portrait = img && !img.startsWith("icons/") ? img : TlcActor.ICONS.traveler;
    const tokenSrc = token || (portrait === TlcActor.ICONS.traveler ? TlcActor.TOKENS.traveler : portrait);
    if (TlcActor._isStockArt(this.img) && this.img !== portrait) updates.img = portrait;
    const current = this.prototypeToken?.texture?.src;
    if (TlcActor._isStockArt(current) && current !== tokenSrc) updates["prototypeToken.texture.src"] = tokenSrc;
    return updates;
  }

  async _removeImprintItems(imprints) {
    const names = new Set();
    for (const imp of imprints) for (const link of imp.system.abilities ?? []) names.add(link.name);
    const ids = this.items
      .filter((i) => i.type === "ability" && names.has(i.name) && !i.system.active)
      .map((i) => i.id);
    ids.push(...imprints.map((i) => i.id));
    await this.deleteEmbeddedDocuments("Item", ids);
  }

  async clearImprint() {
    const imprints = this.items.filter((i) => i.type === "imprint");
    const updates = { "system.imprint": "", ...this._imprintArtUpdates(null, null) };
    for (const imp of imprints) {
      for (const [key, dots] of Object.entries(imp.system.gambits ?? {})) {
        if (!dots || !(key in this.system.gambits)) continue;
        const current = updates[`system.gambits.${key}.value`] ?? this.system.gambits[key].value;
        updates[`system.gambits.${key}.value`] = Math.max(0, current - dots);
      }
    }
    if (imprints.length) await this._removeImprintItems(imprints);
    await this.update(updates);
  }

  get imprintItem() {
    return this.items.get(this.system.imprint) ?? this.items.find((i) => i.type === "imprint") ?? null;
  }

  async gainHeroism(amount = 1, reason = "") {
    if (this.type !== "traveler") return;
    const h = this.system.heroism;
    const value = Math.min(h.max, h.value + amount);
    const gained = value - h.value;
    await this.update({ "system.heroism.value": value });
    await postCard({
      title: this.name,
      subtitle: game.i18n.localize("TLC.Heroism.Title"),
      outcome: { label: game.i18n.format("TLC.Heroism.Gained", { n: gained }) },
      lines: [reason, gained < amount ? game.i18n.localize("TLC.Heroism.AtMax") : ""].filter(Boolean),
      css: "heroism",
    }, { actor: this });
  }

  async spendHeroism(amount = 1, reason = "", { chat = true } = {}) {
    if (this.type !== "traveler" || amount <= 0) return true;
    const h = this.system.heroism;
    if (h.value < amount) {
      ui.notifications.warn(game.i18n.format("TLC.Heroism.NotEnough", { name: this.name }));
      return false;
    }
    await this.update({ "system.heroism.value": h.value - amount });
    if (chat) {
      await postCard({
        title: this.name,
        subtitle: game.i18n.localize("TLC.Heroism.Title"),
        outcome: { label: game.i18n.format("TLC.Heroism.Spent", { n: amount }) },
        lines: [reason].filter(Boolean),
        css: "heroism",
      }, { actor: this });
    }
    return true;
  }

  async takeHarm(amount, options = {}) {
    if (this.type !== "traveler") return;
    const harm = this.system.harm;
    await this.update({ "system.harm.value": Math.min(harm.max, harm.value + amount) }, options);
  }

  async healHarm(amount, options = {}) {
    if (this.type !== "traveler") return;
    await this.update({ "system.harm.value": Math.max(0, this.system.harm.value - amount) }, options);
  }

  async rollTurningPoint() {
    if (this.type !== "traveler") return;
    const { roll, results } = await rollDice(1);
    const die = results[0];
    const undaunted = die === 6;
    await this.update({ "system.status": undaunted ? "undaunted" : "shattered" });
    const inadequacy = this.system.inadequacy;
    await postCard({
      title: this.name,
      subtitle: game.i18n.localize("TLC.TurningPoint.Title"),
      dice: [{ result: die, css: dieClass(die, { kept: true }) }],
      outcome: { label: game.i18n.localize(undaunted ? "TLC.Status.Undaunted" : "TLC.Status.Shattered") },
      lines: [
        game.i18n.localize(undaunted ? "TLC.TurningPoint.UndauntedText" : "TLC.TurningPoint.ShatteredText"),
        !undaunted && inadequacy ? `${game.i18n.localize("TLC.Traveler.Inadequacy")}: <b>${inadequacy}</b>` : "",
      ].filter(Boolean),
      css: undaunted ? "success" : "bad",
    }, { actor: this, rolls: [roll] });

    if (!undaunted) {
      for (const other of game.actors.filter((a) => a.type === "traveler" && a.id !== this.id && a.isOwner)) {
        const counselor = other.items.find((i) => i.type === "ability" && i.system.active && i.system.key === "crisisCounselor");
        if (counselor) ui.notifications.info(game.i18n.format("TLC.TurningPoint.Counselor", { name: other.name }));
      }
    }
  }

  async resetUses(scope) {
    if (this.type !== "traveler") return;
    const pers = TLC.resets[scope] ?? [scope];
    const updates = this.items
      .filter((i) => i.type === "ability" && pers.includes(i.system.per) && i.system.uses.value > 0)
      .map((i) => ({ _id: i.id, "system.uses.value": 0 }));
    if (updates.length) await this.updateEmbeddedDocuments("Item", updates);
    if (pers.includes("encounter")) {
      const armor = this.items
        .filter((i) => i.type === "gear" && i.system.armorActive)
        .map((i) => ({ _id: i.id, "system.armorActive": false }));
      if (armor.length) await this.updateEmbeddedDocuments("Item", armor);
    }
    if (pers.includes("phase") && this.system.status) await this.update({ "system.status": "" });
  }

  async transform() {
    if (this.type !== "traveler") return;
    const current = this.imprintItem;
    const targetKey = current?.system.transformsInto;
    const pack = game.packs.get("tlc.imprints");
    let target = null;
    if (pack && targetKey) {
      const docs = await pack.getDocuments();
      target = docs.find((d) => d.system.key === targetKey) ?? null;
    }
    if (!target) return ui.notifications.warn(game.i18n.localize("TLC.HardTruth.NoTarget"));

    const chosen = this.items.filter((i) => i.type === "ability" && i.system.active).length;
    const oldKeys = new Set(this.system.gambitKeys);
    const newKeys = new Set(TLC.gambitSets[target.system.gambitSet]);
    let orphanDots = 0;
    const updates = {};
    for (const key of oldKeys) {
      if (!newKeys.has(key)) {
        orphanDots += this.system.gambits[key].value;
        updates[`system.gambits.${key}.value`] = 0;
      }
    }
    const oldAbilities = new Set((current.system.abilities ?? []).map((l) => l.name));
    const keepIds = this.items
      .filter((i) => i.type === "ability" && i.system.active && !oldAbilities.has(i.name))
      .map((i) => i.id);
    const removeIds = this.items
      .filter((i) => i.type === "ability" && oldAbilities.has(i.name) && !keepIds.includes(i.id))
      .map((i) => i.id);
    if (removeIds.length) await this.deleteEmbeddedDocuments("Item", removeIds);
    await this.update({ ...updates, "system.hardTruth.value": 0 });
    await this.createEmbeddedDocuments("Item", [target.toObject()], { tlcKeepDots: true });

    await postCard({
      title: this.name,
      subtitle: game.i18n.localize("TLC.HardTruth.Transform"),
      outcome: { label: target.name },
      lines: [
        game.i18n.format("TLC.HardTruth.TransformChoose", { n: chosen }),
        orphanDots ? game.i18n.format("TLC.HardTruth.TransformDots", { n: orphanDots }) : "",
        game.i18n.localize("TLC.HardTruth.TransformTruth"),
      ].filter(Boolean),
      css: "heroism",
    }, { actor: this });
  }

  async addCrew(actor) {
    if (this.type !== "vehicle" || actor?.type !== "traveler") return;
    if (this.system.crew.some((c) => c.id === actor.id)) return;
    await this.update({
      "system.crew": [...this.system.crew, { id: actor.id, uuid: actor.uuid, name: actor.name }],
    });
    if (actor.isOwner && actor.system.vehicle !== this.id) await actor.update({ "system.vehicle": this.id });
  }

  async removeCrew(id) {
    if (this.type !== "vehicle") return;
    await this.update({ "system.crew": this.system.crew.filter((c) => c.id !== id) });
    const actor = game.actors.get(id);
    if (actor?.isOwner && actor.system.vehicle === this.id) await actor.update({ "system.vehicle": "" });
  }

  async addFaction(data) {
    if (this.type !== "vehicle") return;
    if (data.uuid && this.system.factions.some((f) => f.uuid === data.uuid)) return;
    const entry = {
      name: data.name || game.i18n.localize("TLC.Faction.DefaultName"),
      uuid: data.uuid ?? "",
      rapport: Number(data.rapport) || 0,
      tokens: 0,
    };
    await this.update({ "system.factions": [...this.system.factions, entry] });
  }

  async inspect({ starting = false } = {}) {
    if (this.type !== "vehicle") return;
    const rolls = [];
    const lines = [];
    const dice = [];
    const r = async (n = 1) => {
      const out = await rollDice(n);
      rolls.push(out.roll);
      return out.results;
    };

    const [good] = await r();
    dice.push({ result: good, css: dieClass(good), label: game.i18n.localize("TLC.Inspect.Good") });
    const proCount = good === 6 ? 2 : good >= 4 ? 1 : 0;
    let conCount;
    if (starting) conCount = 3;
    else {
      const [busted] = await r();
      dice.push({ result: busted, css: dieClass(busted), label: game.i18n.localize("TLC.Inspect.Busted") });
      conCount = busted === 6 ? 1 : busted >= 2 ? 2 : 3;
    }

    const pack = game.packs.get("tlc.features");
    const features = pack ? await pack.getDocuments() : [];
    const find = (kind, roll) => features.find((f) => f.system.kind === kind && f.system.roll === roll);
    const have = new Set(this.items.filter((i) => i.type === "feature").map((i) => i.name));
    const toCreate = [];

    for (let i = 0; i < proCount; i++) {
      let pro = null;
      for (let guard = 0; guard < 20 && !pro; guard++) {
        const [d] = await r();
        const f = find("pro", d);
        if (f && !have.has(f.name)) pro = f;
      }
      if (pro) {
        have.add(pro.name);
        toCreate.push(pro.toObject());
        lines.push(`<b>${game.i18n.localize("TLC.Feature.Kind.pro")}:</b> ${pro.name}`);
      }
    }
    for (let i = 0; i < conCount; i++) {
      let con = null;
      for (let guard = 0; guard < 20 && !con; guard++) {
        const [table, d] = await r(2);
        const kind = table <= 3 ? "major" : "minor";
        const f = find(kind, d);
        if (f && !have.has(f.name)) con = f;
      }
      if (con) {
        have.add(con.name);
        toCreate.push(con.toObject());
        lines.push(`<b>${game.i18n.localize(`TLC.Feature.Kind.${con.system.kind}`)}:</b> ${con.name}`);
      }
    }
    if (!features.length) lines.push(game.i18n.localize("TLC.Inspect.NoPack"));
    if (toCreate.length) await this.createEmbeddedDocuments("Item", toCreate);

    await postCard({
      title: this.name,
      subtitle: game.i18n.localize("TLC.Inspect.Title"),
      dice,
      outcome: { label: game.i18n.format("TLC.Inspect.Result", { pros: proCount, cons: conCount }) },
      lines: lines.length ? lines : [game.i18n.localize("TLC.Inspect.Nothing")],
      css: "neutral",
    }, { actor: this, rolls });
  }
}
