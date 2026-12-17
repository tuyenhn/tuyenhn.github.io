// Demo for the post: how much storage or memory a dense LLM takes in FP16.
// Size = number of parameters × 2 bytes (1 GB = 10^9 bytes). Only the weights are counted.
// The slider has a log scale. The markers are open-weight dense models, and the models in the table at the top of the post.
// A drag that comes near a marker snaps to it; a click on a model button moves the slider to that model.
// The markup is `<figure class="model-size-demo">` in `index.md`; the styles are `.model-size-demo` in `assets/styles.css`.
(() => {
  const figure = document.querySelector(".model-size-demo");
  if (!figure) {
    return;
  }

  // ---- settings

  const BYTES_PER_PARAM = 2;
  // the slider value is log10 of the number of parameters: 0.5 billion to 20 trillion
  const MIN = Math.log10(0.5e9);
  const MAX = Math.log10(20e12);
  const STEP = 0.01;
  // while you drag, the slider snaps to a marker that is closer than this many pixels
  const SNAP_PX = 6;
  // the width of the slider thumb in `assets/styles.css`
  const THUMB_PX = 18;
  const START = "Llama 3.1 8B";

  // "open": open-weight dense models, with their real parameter counts (so "8B" is 8.03 billion).
  // "table": the models in the table at the top of the post; most of these sizes are alleged or estimated.
  const MODELS = [
    {label: "Gemma 3 1B", params: 1e9, group: "open"},
    {label: "Llama 3.1 8B", params: 8.03e9, group: "open"},
    {label: "Phi-4 14B", params: 14.7e9, group: "open"},
    {label: "Qwen3.8 27B", params: 27e9, group: "open"},
    {label: "Qwen4 35B-A3B", params: 35e9, group: "open"},
    {label: "Llama 3.3 70B", params: 70.6e9, group: "open"},
    {label: "Mistral Large 2 123B", params: 123e9, group: "open"},
    {label: "GPT-3 175B", params: 175e9, group: "table"},
    {label: "DeepSeek V4.1 Flash 1017 552B", params: 552e9, group:"open"},
    {label: "Amazon Ergo 1.1T", params: 1.1e12, group:"open"},
    {label: "Gemini for Siri ~1.2T", params: 1.2e12, group: "table"},
    {label: "GPT-4 ~1.8T", params: 1.8e12, group: "table"},
    {label: "Grok 4.7 2.1T", params: 2.1e12, group: "table"},
    {label: "Kimi K3.1 Pro 2.8T", params: 2.8e12, group: "open"},
    {label: "Claude Fable 5 ~3.5T", params: 3.5e12, group: "table"},
    {label: "Claude Opus ~5T", params: 5e12, group: "table"},
    {label: "Grok 5 6T", params: 6e12, group: "table"},
    {label: "Grok 5 10T", params: 10e12, group: "table"}
  ];
  const GROUPS = [
    {group: "open", heading: "Open-weight dense models:"},
    {group: "table", heading: "From the table above (most sizes alleged):"}
  ];

  // memory of some devices, in GB; a model fits when its size is not more than this
  const DEVICES = [
    {label: "Phone", gb: 8},
    {label: "Laptop", gb: 16},
    {label: "RTX 5090", gb: 32},
    {label: "Mac Studio", gb: 512}
  ];
  // the line below the devices gives the number of these GPUs
  const H100_GB = 80;

  // the labels on the axis below the slider
  const AXIS = [[1e9, "1B"], [10e9, "10B"], [100e9, "100B"], [1e12, "1T"], [10e12, "10T"]];

  // ---- helpers

  // the place of a parameter count on the slider, as a percentage of the track
  const position = params => `${((Math.log10(params) - MIN) / (MAX - MIN)) * 100}%`;

  const threeDigits = new Intl.NumberFormat("en-GB", {maximumSignificantDigits: 3});
  const wholeNumber = new Intl.NumberFormat("en-GB");
  // the larger unit from 999.5 up, so that a rounded number never shows as "1,000"
  const paramsText = n => (n >= 999.5e9 ? `${threeDigits.format(n / 1e12)} trillion` : `${threeDigits.format(n / 1e9)} billion`);
  const paramsShort = n => (n >= 999.5e9 ? `${threeDigits.format(n / 1e12)}T` : `${threeDigits.format(n / 1e9)}B`);
  const bytesText = n => (n >= 999.5e9 ? `${threeDigits.format(n / 1e12)} TB` : `${threeDigits.format(n / 1e9)} GB`);

  const htmlEl = (name, className, parent) => {
    const node = document.createElement(name);
    if (className) {
      node.className = className;
    }
    parent?.append(node);
    return node;
  };
  const svgEl = (name, attrs, parent) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attrs)) {
      node.setAttribute(key, value);
    }
    parent?.append(node);
    return node;
  };

  // ---- the readout: the model name, the headline (parameters → size), and the devices it fits in

  const readout = htmlEl("div", "model-size-demo-readout");
  const nameLine = htmlEl("div", "model-size-demo-name", readout);
  const headline = htmlEl("div", "model-size-demo-headline", readout);
  const stat = unit => {
    const box = htmlEl("div", "model-size-demo-stat", headline);
    const value = htmlEl("div", "model-size-demo-value", box);
    htmlEl("div", "model-size-demo-unit", box).textContent = unit;
    return value;
  };
  const paramsValue = stat("parameters");
  htmlEl("div", "model-size-demo-arrow", headline).textContent = "→";
  const sizeValue = stat("in FP16");

  const fits = htmlEl("div", "model-size-demo-fits");
  htmlEl("span", "", fits).textContent = "Fits in:";
  const deviceTags = DEVICES.map(() => htmlEl("span", "model-size-demo-device", fits));
  const extraLine = htmlEl("div", "model-size-demo-extra");

  // ---- the slider: the SVG draws the rail, the fill, and the marker ticks; the range input on top shows only the thumb

  const track = htmlEl("div", "model-size-demo-track");
  const trackSvg = svgEl("svg", {"aria-hidden": "true"}, track);
  svgEl("line", {class: "model-size-demo-rail", x1: "0%", x2: "100%", y1: "50%", y2: "50%"}, trackSvg);
  const fill = svgEl("line", {class: "model-size-demo-fill", x1: "0%", x2: "0%", y1: "50%", y2: "50%"}, trackSvg);
  const ticks = new Map(MODELS.map(model => {
    const x = position(model.params);
    return [model, svgEl("line", {class: `model-size-demo-tick is-${model.group}`, x1: x, x2: x, y1: "15%", y2: "85%"}, trackSvg)];
  }));
  const slider = htmlEl("input", "", track);
  Object.assign(slider, {type: "range", min: MIN, max: MAX, step: STEP});
  slider.setAttribute("aria-label", "Number of parameters (log scale)");

  const axis = svgEl("svg", {class: "model-size-demo-axis", "aria-hidden": "true"});
  for (const [params, label] of AXIS) {
    const x = position(params);
    svgEl("line", {x1: x, x2: x, y1: 0, y2: 4}, axis);
    svgEl("text", {class: "is-params", x, y: 16, "text-anchor": "middle"}, axis).textContent = label;
    svgEl("text", {class: "is-bytes", x, y: 30, "text-anchor": "middle"}, axis).textContent = bytesText(params * BYTES_PER_PARAM);
  }

  // ---- the model buttons; a pointer on a button, or the focus, makes its tick thicker

  const markers = htmlEl("div", "model-size-demo-markers");
  const buttons = new Map();
  for (const {group, heading} of GROUPS) {
    const row = htmlEl("div", `model-size-demo-group is-${group}`, markers);
    htmlEl("span", "", row).textContent = heading;
    for (const model of MODELS.filter(m => m.group === group)) {
      const button = htmlEl("button", "", row);
      button.type = "button";
      button.textContent = model.label;
      button.addEventListener("click", () => select(model));
      for (const [type, on] of [["pointerenter", true], ["pointerleave", false], ["focus", true], ["blur", false]]) {
        button.addEventListener(type, () => ticks.get(model).classList.toggle("is-hover", on));
      }
      buttons.set(model, button);
    }
  }

  figure.prepend(readout, fits, extraLine, track, axis, markers);

  // ---- show one size; `model` is the marker at the slider, or null

  const show = (params, model) => {
    const bytes = params * BYTES_PER_PARAM;
    nameLine.textContent = model ? model.label : "";
    paramsValue.textContent = paramsShort(params);
    sizeValue.textContent = bytesText(bytes);
    fill.setAttribute("x2", position(params));

    DEVICES.forEach((device, i) => {
      const fitsIn = bytes <= device.gb * 1e9;
      deviceTags[i].dataset.fits = fitsIn;
      deviceTags[i].textContent = `${fitsIn ? "✓" : "✗"} ${device.label} (${device.gb} GB)`;
    });
    const gpus = Math.ceil(bytes / (H100_GB * 1e9));
    extraLine.textContent = `That is ${wholeNumber.format(gpus)} H100 GPU${gpus === 1 ? "" : "s"} (${H100_GB} GB each).`;

    for (const [m, button] of buttons) {
      button.setAttribute("aria-pressed", m === model);
      ticks.get(m).classList.toggle("is-active", m === model);
    }
    slider.setAttribute("aria-valuetext", `${model ? `${model.label}: ` : ""}${paramsText(params)} parameters, ${bytesText(bytes)}`);
  };

  const select = model => {
    slider.value = Math.log10(model.params);
    show(model.params, model);
  };

  // ---- drag and keys

  const nearestModel = log => MODELS.reduce((best, model) =>
    (Math.abs(Math.log10(model.params) - log) < Math.abs(Math.log10(best.params) - log) ? model : best));

  // only a drag snaps; with the arrow keys, a snap would stop the slider at each marker
  let dragging = false;
  slider.addEventListener("pointerdown", () => {
    dragging = true;
  });
  for (const type of ["pointerup", "pointercancel"]) {
    window.addEventListener(type, () => {
      dragging = false;
    });
  }

  slider.addEventListener("input", () => {
    const log = Number(slider.value);
    const model = nearestModel(log);
    const gap = Math.abs(Math.log10(model.params) - log);
    const snap = (SNAP_PX / (slider.clientWidth - THUMB_PX)) * (MAX - MIN);
    if (gap <= STEP / 2 || (dragging && gap < snap)) {
      select(model);
    } else {
      show(10 ** log, null);
    }
  });

  select(MODELS.find(model => model.label === START));
})();
