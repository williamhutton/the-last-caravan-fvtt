export function clockSvg(value, max, { key = "", itemId = "", index = "", cls = "" } = {}) {
  const n = Math.max(1, Number(max) || 1);
  const filled = Math.clamp(Number(value) || 0, 0, n);
  const r = 46;
  const c = 50;
  const point = (angle) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return `${(c + r * Math.cos(rad)).toFixed(3)},${(c + r * Math.sin(rad)).toFixed(3)}`;
  };
  let segments = "";
  if (n === 1) {
    segments = `<circle class="clock-seg${filled ? " filled" : ""}" data-index="0" cx="${c}" cy="${c}" r="${r}"></circle>`;
  } else {
    const step = 360 / n;
    for (let i = 0; i < n; i++) {
      const a = point(i * step);
      const b = point((i + 1) * step);
      const large = step > 180 ? 1 : 0;
      segments += `<path class="clock-seg${i < filled ? " filled" : ""}" data-index="${i}" d="M${c},${c} L${a} A${r},${r} 0 ${large} 1 ${b} Z"></path>`;
    }
  }
  const data = [
    key ? `data-key="${key}"` : "",
    itemId ? `data-item-id="${itemId}"` : "",
    index !== "" ? `data-index="${index}"` : "",
  ].join(" ");
  return `<svg class="tlc-clock ${cls}" viewBox="0 0 100 100" data-value="${filled}" data-max="${n}" ${data}>${segments}<circle class="clock-rim" cx="${c}" cy="${c}" r="${r}"></circle></svg>`;
}

export const registerHandlebarsHelpers = function () {
  Handlebars.registerHelper("numLoop", function (num, options) {
    let result = "";
    for (let i = 0, j = Number(num) || 0; i < j; i++) result += options.fn(i);
    return result;
  });

  Handlebars.registerHelper("iff", function (a, operator, b, opts) {
    let bool = false;
    switch (operator) {
      case "==":
        bool = a == b;
        break;
      case "===":
        bool = a === b;
        break;
      case ">":
        bool = Number(a) > Number(b);
        break;
      case "<":
        bool = Number(a) < Number(b);
        break;
      case ">=":
        bool = Number(a) >= Number(b);
        break;
      case "<=":
        bool = Number(a) <= Number(b);
        break;
      case "!=":
        bool = a != b;
        break;
      default:
        throw new Error("Unknown operator " + operator);
    }
    return bool ? opts.fn(this) : opts.inverse(this);
  });

  Handlebars.registerHelper("plus", (a, b) => (Number(a) || 0) + (Number(b) || 0));

  Handlebars.registerHelper("signed", (v) => {
    const n = Number(v) || 0;
    return n > 0 ? `+${n}` : String(n);
  });

  Handlebars.registerHelper("tlcClock", function (value, max, options) {
    const hash = options?.hash ?? {};
    return new Handlebars.SafeString(clockSvg(value, max, hash));
  });

  Handlebars.registerHelper("tlcTrack", function (options) {
    const h = options.hash;
    const max = Number(h.max) || 0;
    const value = Number(h.value) || 0;
    const divider = Number(h.divider) || 0;
    const shape = h.shape ?? "circle";
    let out = "";
    for (let i = 0; i < max; i++) {
      if (divider && i === divider) out += `<span class="track-divider"></span>`;
      const extra = h.ghostFrom !== undefined && i >= Number(h.ghostFrom) ? " ghost" : "";
      out += `<span class="pip ${shape}${i < value ? " active" : ""}${extra}" data-index="${i}"></span>`;
    }
    const attrs = [
      h.key ? `data-key="${h.key}"` : "",
      h.itemId ? `data-item-id="${h.itemId}"` : "",
      `data-value="${value}"`,
      `data-max="${max}"`,
    ].join(" ");
    return new Handlebars.SafeString(`<div class="tlc-track ${h.cls ?? ""}" ${attrs}>${out}</div>`);
  });
};
