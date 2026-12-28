export const DEFAULT_SCENE = {
  src: "systems/tlc/ui/scene-background.webp",
  width: 4000,
  height: 2600,
  gridSize: 100,
  backgroundColor: "#5f5473",
};

export function registerSceneSettings() {
  game.settings.register("tlc", "startingSceneCreated", {
    scope: "world",
    config: false,
    type: Boolean,
    default: false,
  });
}

function hasBackground(data) {
  return Boolean(
    foundry.utils.getProperty(data, "background.src") ||
      data.img ||
      data.levels?.some((l) => foundry.utils.getProperty(l, "background.src")),
  );
}

export function defaultSceneBackground(scene, data) {
  if (hasBackground(data)) return;
  const updates = {};
  if (data.width === undefined) updates.width = DEFAULT_SCENE.width;
  if (data.height === undefined) updates.height = DEFAULT_SCENE.height;
  if (foundry.utils.getProperty(data, "grid.size") === undefined) updates["grid.size"] = DEFAULT_SCENE.gridSize;

  const level = scene.levels?.contents?.[0];
  if (level) {
    const levelUpdates = { "background.src": DEFAULT_SCENE.src };
    if (data.backgroundColor === undefined) levelUpdates["background.color"] = DEFAULT_SCENE.backgroundColor;
    level.updateSource(levelUpdates);
  } else {
    updates["background.src"] = DEFAULT_SCENE.src;
    if (data.backgroundColor === undefined) updates.backgroundColor = DEFAULT_SCENE.backgroundColor;
  }
  scene.updateSource(updates);
}

const WELCOME_SCENE_ID = "NUEDEFAULTSCENE0";

let pendingScene = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForCanvasIdle(timeout = 20000) {
  for (let waited = 0; canvas.loading && waited < timeout; waited += 100) await sleep(100);
}

let activating = null;
let recheck = false;

async function activateStartingScene({ delay = 0 } = {}) {
  if (activating) {
    recheck = true;
    return activating;
  }
  activating = (async () => {
    do {
      recheck = false;
      if (delay) await sleep(delay);
      await waitForCanvasIdle();
      const scene = game.scenes.get(pendingScene);
      if (scene && !scene.active) await scene.activate();
      await sleep(250);
    } while (recheck);
  })();
  try {
    await activating;
  } finally {
    activating = null;
  }
}

export function onSceneCreated(scene) {
  if (pendingScene && scene.id === WELCOME_SCENE_ID && game.user.isActiveGM) {
    activateStartingScene({ delay: 500 });
  }
}

export async function createStartingScene() {
  if (!game.user.isActiveGM) return;
  if (game.settings.get("tlc", "startingSceneCreated")) return;
  await game.settings.set("tlc", "startingSceneCreated", true);
  if (game.scenes.some((s) => s.id !== WELCOME_SCENE_ID)) return;
  const scene = await getDocumentClass("Scene").create({
    name: game.i18n.localize("TLC.Scene.StartingName"),
    navigation: true,
    background: { src: DEFAULT_SCENE.src },
    width: DEFAULT_SCENE.width,
    height: DEFAULT_SCENE.height,
    backgroundColor: DEFAULT_SCENE.backgroundColor,
    grid: { type: CONST.GRID_TYPES.GRIDLESS, size: DEFAULT_SCENE.gridSize },
  });
  if (!scene) return;
  pendingScene = scene.id;
  activateStartingScene();
}
