export default class TlcGamePause extends foundry.applications.ui.GamePause {
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.icon = "systems/tlc/ui/pause.webp";
    context.spin = false;
    return context;
  }
}
