export async function postCard(data, { actor = null, rolls = [] } = {}) {
  const content = await foundry.applications.handlebars.renderTemplate(
    "systems/tlc/templates/chat/card.hbs",
    data,
  );
  const messageData = {
    user: game.user.id,
    speaker: ChatMessage.getSpeaker({ actor }),
    content,
  };
  const valid = rolls.filter(Boolean);
  if (valid.length) messageData.rolls = valid;
  try {
    ChatMessage.applyRollMode(messageData, game.settings.get("core", "rollMode"));
  } catch (err) {
    console.debug("The Last Caravan | Roll mode not applied", err);
  }
  return ChatMessage.create(messageData);
}

export async function rollDice(n) {
  if (n <= 0) return { roll: null, results: [] };
  const roll = await new Roll(`${n}d6`).evaluate();
  const results = roll.dice[0]?.results.map((r) => r.result) ?? [];
  return { roll, results };
}

export function readGambit(results, { zero = false } = {}) {
  if (!results.length) return { top: 0, sixes: 0, outcome: "bad", zero };
  const top = zero ? Math.min(...results) : Math.max(...results);
  const sixes = zero ? 0 : results.filter((r) => r === 6).length;
  let outcome;
  if (sixes >= 2) outcome = "critical";
  else if (top === 6) outcome = "success";
  else if (top >= 4) outcome = "trouble";
  else outcome = "bad";
  return { top, sixes, outcome, zero };
}

export function ticksFor(outcome) {
  return { critical: 3, success: 2, trouble: 1, bad: 0 }[outcome] ?? 0;
}

export function dieClass(result, { kept = false, extra = "" } = {}) {
  const cls = [result === 6 ? "six" : result >= 4 ? "mid" : "low"];
  if (kept) cls.push("kept");
  if (extra) cls.push(extra);
  return cls.join(" ");
}

export function localizeOutcome(outcome) {
  return {
    label: game.i18n.localize(`TLC.Roll.Outcome.${outcome}`),
    text: game.i18n.localize(`TLC.Roll.Outcome.${outcome}Text`),
  };
}
