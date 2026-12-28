export const preloadHandlebarsTemplates = async function () {
  return foundry.applications.handlebars.loadTemplates([
    "systems/tlc/templates/actor/parts/gear-list.hbs",
    "systems/tlc/templates/actor/parts/ability-list.hbs",
    "systems/tlc/templates/actor/parts/clock-list.hbs",
    "systems/tlc/templates/actor/parts/feature-list.hbs",
    "systems/tlc/templates/item/parts/description.hbs",
  ]);
};
