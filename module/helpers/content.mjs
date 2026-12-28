export const CONTENT_SETTINGS = {
  lostHighway: {
    name: "TLC.Settings.LostHighway.Name",
    hint: "TLC.Settings.LostHighway.Hint",
    packs: ["tlc.lh-imprints", "tlc.lh-abilities", "tlc.lh-gear", "tlc.lh-tables"],
  },
  westwardBound: {
    name: "TLC.Settings.WestwardBound.Name",
    hint: "TLC.Settings.WestwardBound.Hint",
    packs: ["tlc.wb-imprints", "tlc.wb-abilities"],
  },
};

export function registerContentSettings() {
  for (const [key, { name, hint }] of Object.entries(CONTENT_SETTINGS)) {
    game.settings.register("tlc", key, {
      name,
      hint,
      scope: "world",
      config: true,
      type: Boolean,
      default: false,
      onChange: () => {
        ui.compendium?.render();
        for (const app of Object.values(ui.windows)) app.render(false);
        for (const app of foundry.applications.instances.values()) app.render(false);
      },
    });
  }
}

export function contentEnabled(requires) {
  if (!requires) return true;
  try {
    return Boolean(game.settings.get("tlc", requires));
  } catch {
    return false;
  }
}

export function hiddenPacks() {
  const hidden = new Set();
  for (const [key, { packs }] of Object.entries(CONTENT_SETTINGS)) {
    if (!contentEnabled(key)) for (const id of packs) hidden.add(id);
  }
  return hidden;
}

export function enabledPacks(ids) {
  const hidden = hiddenPacks();
  return ids.filter((id) => !hidden.has(id)).map((id) => game.packs.get(id)).filter(Boolean);
}

export function hideDisabledPacks(app, html) {
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root) return;
  const hidden = hiddenPacks();
  if (!hidden.size) return;
  for (const id of hidden) {
    for (const el of root.querySelectorAll(`li.compendium[data-pack="${id}"]`)) el.remove();
  }
  for (const folder of root.querySelectorAll("li.folder")) {
    if (!folder.querySelector("li.compendium[data-pack]")) folder.remove();
  }
}
