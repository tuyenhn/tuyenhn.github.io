// Demos for "The history lesson" in the post: one small interactive figure for each milestone.
// The markup is `<figure class="history-demo" id="history-demo-<name>" data-demo="<name>">` in `index.md` (4 figures);
// the styles are `.history-demo` in `assets/styles.css`.
//   feedback     1948, Wiener: a gecko chases a mosquito with a sense → process → act loop; the reader can cut the loop.
//   pandemonium  1959, Selfridge: feature demons count the lines and angles of a letter, cognitive demons shout, the decision demon picks.
//   attention    2017, Vaswani et al.: self-attention weights for one sentence (made by hand, not from a model).
//   cot          2022, Wei et al.: standard prompting and chain-of-thought prompting (scripted outputs).
// Each figure gets a header with its year and a small timeline; a click on another dot scrolls to that figure.
// With "reduce motion" on, the gecko does not start by itself, and the model output shows at once.
(() => {
  const figures = [...document.querySelectorAll(".history-demo")];
  if (!figures.length) {
    return;
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const thisYear = new Date().getFullYear();

  const MILESTONES = {
    feedback: {year: 1948, title: "Norbert Wiener: feedback loops"},
    pandemonium: {year: 1959, title: "Oliver Selfridge: Pandemonium"},
    attention: {year: 2017, title: "“Attention Is All You Need”"},
    cot: {year: 2022, title: "Chain-of-thought prompting"}
  };
  const TIMELINE = {from: 1940, to: 2030, ticks: [1950, 1975, 2000, 2025]};

  // ---- helpers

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
  const button = (label, parent) => {
    const node = htmlEl("button", "", parent);
    node.type = "button";
    node.textContent = label;
    return node;
  };
  // calls `callback(true)` when the figure comes into the window, and `callback(false)` when it goes out
  const watchVisible = (figure, callback) => {
    new IntersectionObserver(entries => callback(entries.at(-1).isIntersecting), {threshold: 0.2}).observe(figure);
  };
  const percent = new Intl.NumberFormat("en-GB", {style: "percent"});

  // ---- the header of each figure: the year, the title, and the timeline

  const header = name => {
    const {year, title} = MILESTONES[name];
    const head = htmlEl("div", "history-demo-header");
    htmlEl("span", "history-demo-year", head).textContent = year;
    htmlEl("span", "history-demo-title", head).textContent = title;
    htmlEl("span", "history-demo-ago", head).textContent = `${thisYear - year} years ago`;

    const x = y => `${((y - TIMELINE.from) / (TIMELINE.to - TIMELINE.from)) * 100}%`;
    const timeline = svgEl("svg", {class: "history-demo-timeline", role: "group", "aria-label": "Timeline of the milestones"});
    // the axis is at y = 16; the labels of the years are below it, "now" is above it
    svgEl("line", {class: "history-demo-axis", x1: "0%", x2: "100%", y1: 16, y2: 16}, timeline);
    for (const tick of TIMELINE.ticks) {
      svgEl("line", {class: "history-demo-axis", x1: x(tick), x2: x(tick), y1: 16, y2: 20}, timeline);
      svgEl("text", {class: "history-demo-tick", x: x(tick), y: 32, "text-anchor": "middle"}, timeline).textContent = tick;
    }
    svgEl("line", {class: "history-demo-now", x1: x(thisYear), x2: x(thisYear), y1: 9, y2: 23}, timeline);
    svgEl("text", {class: "history-demo-tick", x: x(thisYear), y: 8, dx: -4, "text-anchor": "end"}, timeline).textContent = "now";

    for (const [other, milestone] of Object.entries(MILESTONES)) {
      const target = document.getElementById(`history-demo-${other}`);
      if (other === name || !target) {
        svgEl("circle", {class: other === name ? "history-demo-dot is-current" : "history-demo-dot", cx: x(milestone.year), cy: 16, r: other === name ? 6 : 4}, timeline);
        continue;
      }
      const link = svgEl("a", {href: `#${target.id}`, "aria-label": `Go to ${milestone.year}: ${milestone.title}`}, timeline);
      svgEl("title", {}, link).textContent = `${milestone.year}: ${milestone.title}`;
      svgEl("circle", {class: "history-demo-hit", cx: x(milestone.year), cy: 16, r: 10}, link);
      svgEl("circle", {class: "history-demo-dot", cx: x(milestone.year), cy: 16, r: 4}, link);
      link.addEventListener("click", event => {
        event.preventDefault();
        target.scrollIntoView({behavior: reduceMotion ? "auto" : "smooth", block: "center"});
      });
    }
    return [head, timeline];
  };

  // ---- 1948: feedback loop. Each frame, the gecko senses where the mosquito is, processes the distance, and acts (runs towards it).
  // With the eyes closed, there is no new input: the gecko runs to the place where it last saw the mosquito, and stops there.

  const feedback = figure => {
    // the arena, in SVG units; narrower on a small screen, so that the gecko and the mosquito do not get too small
    const W = figure.clientWidth < 480 ? 360 : 600;
    const H = 220;
    const EDGE = 20;
    // speeds in units per second; the gecko's speed is GAIN × the distance, but not more than GECKO_SPEED
    const MOSQUITO_SPEED = 120;
    const GECKO_SPEED = 150;
    const GAIN = 2.5;
    // how fast the mosquito changes its course (radians per √second)
    const TURN = 5;
    const CATCH_DIST = 20;
    // the readout text changes at most this often (ms); the loop steps light up in turn at this interval (ms)
    const TEXT_MS = 150;
    const STEP_MS = 250;
    const ARROWS = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"];

    const arena = svgEl("svg", {class: "history-demo-arena", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "A gecko chases a mosquito"});
    const beliefLine = svgEl("line", {class: "history-demo-belief-line"}, arena);
    const beliefMark = svgEl("circle", {class: "history-demo-belief", r: 14}, arena);
    const sprite = (emoji, className) => {
      const group = svgEl("g", {}, arena);
      svgEl("text", {class: `history-demo-emoji ${className}`, "text-anchor": "middle", "dominant-baseline": "central"}, group).textContent = emoji;
      return group;
    };
    const geckoSprite = sprite("🦎", "is-gecko");
    const mosquitoSprite = sprite("🦟", "is-mosquito");
    const gotcha = svgEl("text", {class: "history-demo-gotcha", "text-anchor": "middle"}, arena);
    gotcha.textContent = "Gotcha!";

    const loop = htmlEl("div", "history-demo-loop");
    const loopStep = name => {
      const box = htmlEl("div", "history-demo-loop-step", loop);
      htmlEl("div", "history-demo-loop-name", box).textContent = name;
      const value = htmlEl("div", "history-demo-loop-value", box);
      return {box, value};
    };
    const sense = loopStep("1 · Sense");
    htmlEl("span", "history-demo-loop-arrow", loop).textContent = "→";
    const think = loopStep("2 · Process");
    htmlEl("span", "history-demo-loop-arrow", loop).textContent = "→";
    const act = loopStep("3 · Act");
    htmlEl("span", "history-demo-loop-arrow", loop).textContent = "↺";
    const steps = [sense, think, act];

    const controls = htmlEl("div", "history-demo-controls");
    const playButton = button("", controls);
    const eyesButton = button("", controls);
    const score = htmlEl("span", "history-demo-score", controls);

    figure.prepend(...header("feedback"), arena, loop, controls);

    // ---- state

    const gecko = {x: 0.18 * W, y: H / 2};
    const mosquito = {x: 0.78 * W, y: 70, heading: 2.6};
    const belief = {x: mosquito.x, y: mosquito.y};
    const catches = {open: 0, closed: 0};
    let eyesOpen = true;
    let playing = !reduceMotion;
    let visible = false;
    let pointer = null;
    let flash = 0;
    let frame = 0;
    let last = 0;
    let lastText = -Infinity;
    // the last process and act values, for the readout
    let lastMove = {dist: Math.hypot(belief.x - gecko.x, belief.y - gecko.y), speed: 0, angle: Math.atan2(belief.y - gecko.y, belief.x - gecko.x)};

    const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
    const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
    const arrow = angle => ARROWS[((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8];

    // a new mosquito, far from the gecko
    const respawn = () => {
      for (let i = 0; i < 20; i++) {
        mosquito.x = EDGE + Math.random() * (W - 2 * EDGE);
        mosquito.y = EDGE + Math.random() * (H - 2 * EDGE);
        if (Math.hypot(mosquito.x - gecko.x, mosquito.y - gecko.y) > W / 2) {
          break;
        }
      }
      mosquito.heading = Math.random() * 2 * Math.PI;
    };

    const advance = dt => {
      // the mosquito follows the pointer, or flies on a random course and turns back at the edges
      if (pointer) {
        const dx = pointer.x - mosquito.x;
        const dy = pointer.y - mosquito.y;
        const dist = Math.hypot(dx, dy);
        const move = Math.min(dist, 400 * dt);
        if (dist > 0) {
          mosquito.x += (dx / dist) * move;
          mosquito.y += (dy / dist) * move;
        }
      } else {
        mosquito.heading += TURN * Math.sqrt(dt) * gauss();
        mosquito.x += Math.cos(mosquito.heading) * MOSQUITO_SPEED * dt;
        mosquito.y += Math.sin(mosquito.heading) * MOSQUITO_SPEED * dt;
        if (mosquito.x < EDGE || mosquito.x > W - EDGE) {
          mosquito.heading = Math.PI - mosquito.heading;
          mosquito.x = clamp(mosquito.x, EDGE, W - EDGE);
        }
        if (mosquito.y < EDGE || mosquito.y > H - EDGE) {
          mosquito.heading = -mosquito.heading;
          mosquito.y = clamp(mosquito.y, EDGE, H - EDGE);
        }
      }

      // 1. sense: only with the eyes open
      if (eyesOpen) {
        belief.x = mosquito.x;
        belief.y = mosquito.y;
      }
      // 2. process: how far, and in which direction
      const dx = belief.x - gecko.x;
      const dy = belief.y - gecko.y;
      const dist = Math.hypot(dx, dy);
      // 3. act: run towards it, fast when it is far
      const speed = Math.min(GECKO_SPEED, GAIN * dist);
      if (dist > 0.5) {
        gecko.x += (dx / dist) * speed * dt;
        gecko.y += (dy / dist) * speed * dt;
      }
      lastMove = {dist, speed, angle: Math.atan2(dy, dx)};

      if (Math.hypot(mosquito.x - gecko.x, mosquito.y - gecko.y) < CATCH_DIST) {
        catches[eyesOpen ? "open" : "closed"]++;
        flash = 1;
        gotcha.setAttribute("x", gecko.x);
        gotcha.setAttribute("y", Math.max(gecko.y - 24, 16));
        respawn();
        updateScore();
      }
      flash = Math.max(0, flash - dt / 0.8);
    };

    const render = now => {
      geckoSprite.setAttribute("transform", `translate(${gecko.x} ${gecko.y})`);
      mosquitoSprite.setAttribute("transform", `translate(${mosquito.x} ${mosquito.y})`);
      for (const [key, value] of Object.entries({x1: gecko.x, y1: gecko.y, x2: belief.x, y2: belief.y})) {
        beliefLine.setAttribute(key, value);
      }
      beliefMark.setAttribute("cx", belief.x);
      beliefMark.setAttribute("cy", belief.y);
      gotcha.setAttribute("opacity", flash);

      // the loop steps light up in turn; with the eyes closed, the sense step is off
      const running = playing && visible && !reduceMotion;
      const order = eyesOpen ? [0, 1, 2] : [1, 2];
      const current = order[Math.floor(now / STEP_MS) % order.length];
      steps.forEach((step, i) => step.box.classList.toggle("is-active", running && i === current));

      if (now - lastText < TEXT_MS) {
        return;
      }
      lastText = now;
      const {dist, speed, angle} = lastMove;
      sense.value.textContent = eyesOpen ? `Mosquito at ${Math.round(mosquito.x)}, ${Math.round(mosquito.y)}` : "Eyes closed: no input";
      think.value.textContent = dist < 2 ? (eyesOpen ? "On target" : "At the last-seen spot") : `${eyesOpen ? "" : "Last seen "}${Math.round(dist)} away, ${arrow(angle)}`;
      act.value.textContent = speed < 5 ? "Stand still" : `Run ${arrow(angle)}${speed >= GECKO_SPEED - 1 ? " (fast)" : " (slow)"}`;
    };

    const updateScore = () => {
      score.textContent = `Caught: ${catches.open} with eyes open · ${catches.closed} with eyes closed`;
    };
    const updateButtons = () => {
      playButton.textContent = playing ? "Pause" : "Play";
      eyesButton.textContent = eyesOpen ? "Close the gecko’s eyes" : "Open the gecko’s eyes";
      eyesButton.setAttribute("aria-pressed", !eyesOpen);
      sense.box.classList.toggle("is-off", !eyesOpen);
      arena.classList.toggle("is-blind", !eyesOpen);
    };

    const tick = now => {
      frame = 0;
      if (!playing || !visible) {
        return;
      }
      advance(last ? Math.min((now - last) / 1000, 0.05) : 0);
      last = now;
      render(now);
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (playing && visible && !frame) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      render(performance.now());
    };

    playButton.addEventListener("click", () => {
      playing = !playing;
      updateButtons();
      playing ? start() : stop();
    });
    eyesButton.addEventListener("click", () => {
      eyesOpen = !eyesOpen;
      updateButtons();
      lastText = -Infinity;
      if (!frame) {
        render(performance.now());
      }
    });

    // the pointer (or a finger) over the arena steers the mosquito
    const toArena = event => new DOMPoint(event.clientX, event.clientY).matrixTransform(arena.getScreenCTM().inverse());
    for (const type of ["pointermove", "pointerdown"]) {
      arena.addEventListener(type, event => {
        const point = toArena(event);
        pointer = {x: clamp(point.x, EDGE, W - EDGE), y: clamp(point.y, EDGE, H - EDGE)};
      });
    }
    for (const type of ["pointerleave", "pointercancel"]) {
      arena.addEventListener(type, () => {
        pointer = null;
      });
    }

    watchVisible(figure, isVisible => {
      visible = isVisible;
      visible ? start() : stop();
    });

    updateScore();
    updateButtons();
    render(0);
  };

  // ---- 1959: Pandemonium. The image demon is the 3 × 3 grid of points with 20 strokes that the reader can switch on and off.
  // Feature demons count the lines (a line can be more than one stroke) and the angles between strokes at each point.
  // Each cognitive demon shouts as loud as its letter's feature counts match the counts of the drawing
  // (sum of the smaller counts / sum of the larger counts). The decision demon picks the loudest one.

  const pandemonium = figure => {
    // the letters as lines through points of the grid; x is 0 to 2 (left to right), y is 0 to 2 (top to bottom).
    // No two letters have the same feature counts.
    const LETTERS = {
      A: [[[0, 2], [0, 1], [1, 0], [2, 1], [2, 2]], [[0, 1], [2, 1]]],
      C: [[[2, 0], [0, 0], [0, 2], [2, 2]]],
      E: [[[2, 0], [0, 0], [0, 2], [2, 2]], [[0, 1], [2, 1]]],
      F: [[[2, 0], [0, 0], [0, 2]], [[0, 1], [2, 1]]],
      H: [[[0, 0], [0, 2]], [[2, 0], [2, 2]], [[0, 1], [2, 1]]],
      I: [[[0, 0], [2, 0]], [[1, 0], [1, 2]], [[0, 2], [2, 2]]],
      K: [[[0, 0], [0, 2]], [[0, 1], [1, 1]], [[2, 0], [1, 1], [2, 2]]],
      L: [[[0, 0], [0, 2], [2, 2]]],
      M: [[[0, 2], [0, 0], [1, 1], [2, 0], [2, 2]]],
      N: [[[0, 2], [0, 0], [2, 2], [2, 0]]],
      O: [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]],
      P: [[[0, 2], [0, 0], [2, 0], [2, 1], [0, 1]]],
      T: [[[0, 0], [2, 0]], [[1, 0], [1, 2]]],
      U: [[[0, 0], [0, 2], [2, 2], [2, 0]]],
      V: [[[0, 0], [0, 1], [1, 2], [2, 1], [2, 0]]],
      X: [[[0, 0], [2, 2]], [[2, 0], [0, 2]]],
      Y: [[[0, 0], [1, 1], [2, 0]], [[1, 1], [1, 2]]],
      Z: [[[0, 0], [2, 0], [0, 2], [2, 2]]]
    };
    const START = "H";
    // letters whose English name starts with a vowel sound: "an H", "a K"
    const AN = new Set("AEFHILMNORSX");
    const FEATURES = [
      {key: "vertical", label: "Vertical lines", glyph: "│"},
      {key: "horizontal", label: "Horizontal lines", glyph: "─"},
      {key: "oblique", label: "Oblique lines", glyph: "╱"},
      {key: "right", label: "Right angles", glyph: "∟"},
      {key: "acute", label: "Acute angles", glyph: "∠"}
    ];
    // the place of grid point (x, y) in the SVG
    const px = x => 20 + x * 50;
    const py = y => 20 + y * 70;
    const COLS = ["left", "middle", "right"];
    const ROWS = ["top", "middle", "bottom"];
    const pointName = (x, y) => (x === 1 && y === 1 ? "centre" : `${ROWS[y]}-${COLS[x]}`);

    // a stroke joins two neighbouring points; its id is "x1y1x2y2", with the smaller point first
    const strokeId = (a, b) => {
      const [p, q] = a[0] * 10 + a[1] < b[0] * 10 + b[1] ? [a, b] : [b, a];
      return `${p[0]}${p[1]}${q[0]}${q[1]}`;
    };
    const ends = id => [[Number(id[0]), Number(id[1])], [Number(id[2]), Number(id[3])]];
    const STROKES = [];
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        if (x < 2) {
          STROKES.push(strokeId([x, y], [x + 1, y]));
        }
        if (y < 2) {
          STROKES.push(strokeId([x, y], [x, y + 1]));
        }
        if (x < 2 && y < 2) {
          STROKES.push(strokeId([x, y], [x + 1, y + 1]), strokeId([x + 1, y], [x, y + 1]));
        }
      }
    }
    const strokesOf = lines => {
      const set = new Set();
      for (const line of lines) {
        for (let i = 1; i < line.length; i++) {
          const [a, b] = [line[i - 1], line[i]];
          const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
          const sx = (b[0] - a[0]) / n;
          const sy = (b[1] - a[1]) / n;
          for (let k = 0; k < n; k++) {
            set.add(strokeId([a[0] + k * sx, a[1] + k * sy], [a[0] + (k + 1) * sx, a[1] + (k + 1) * sy]));
          }
        }
      }
      return set;
    };

    // ---- the feature demons

    // the direction of a stroke: horizontal, vertical, or one of the two obliques
    const kind = id => {
      const [p, q] = ends(id);
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      return dy === 0 ? "h" : dx === 0 ? "v" : dx * dy > 0 ? "down" : "up";
    };
    const countFeatures = drawn => {
      const ids = [...drawn];
      // a line is a chain of strokes of the same kind that join end to end
      const parent = ids.map((_, i) => i);
      const root = i => (parent[i] === i ? i : (parent[i] = root(parent[i])));
      ids.forEach((a, i) => ids.forEach((b, j) => {
        const shared = ends(a).some(p => ends(b).some(q => p[0] === q[0] && p[1] === q[1]));
        if (j > i && kind(a) === kind(b) && shared) {
          parent[root(i)] = root(j);
        }
      }));
      const lines = {h: new Set(), v: new Set(), down: new Set(), up: new Set()};
      ids.forEach((id, i) => lines[kind(id)].add(root(i)));

      // the angle between each two strokes that leave the same point: 90° is a right angle, 45° is an acute angle
      const leaving = new Map();
      for (const id of ids) {
        const [p, q] = ends(id);
        for (const [from, to] of [[p, q], [q, p]]) {
          const key = from.join();
          leaving.set(key, [...(leaving.get(key) ?? []), [to[0] - from[0], to[1] - from[1]]]);
        }
      }
      let right = 0;
      let acute = 0;
      for (const dirs of leaving.values()) {
        dirs.forEach((a, i) => dirs.slice(i + 1).forEach(b => {
          const cos = (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b));
          if (Math.abs(cos) < 1e-9) {
            right++;
          } else if (cos > 0) {
            acute++;
          }
        }));
      }
      return {vertical: lines.v.size, horizontal: lines.h.size, oblique: lines.down.size + lines.up.size, right, acute};
    };
    const TEMPLATES = Object.fromEntries(Object.entries(LETTERS).map(([letter, lines]) => [letter, countFeatures(strokesOf(lines))]));
    const similarity = (a, b) => {
      let low = 0;
      let high = 0;
      for (const {key} of FEATURES) {
        low += Math.min(a[key], b[key]);
        high += Math.max(a[key], b[key]);
      }
      return high ? low / high : 0;
    };

    // ---- the markup

    const board = htmlEl("div", "history-demo-pandemonium");
    const left = htmlEl("div", "history-demo-pd-image", board);
    htmlEl("div", "history-demo-pd-heading", left).textContent = "Image demon: you draw";
    const grid = svgEl("svg", {class: "history-demo-pd-grid", viewBox: "0 0 140 180", role: "group", "aria-label": "Strokes of the letter"}, left);
    const strokeNodes = new Map();
    for (const id of STROKES) {
      const [p, q] = ends(id);
      const coords = {x1: px(p[0]), y1: py(p[1]), x2: px(q[0]), y2: py(q[1])};
      const group = svgEl("g", {class: "history-demo-pd-stroke", role: "button", tabindex: 0, "aria-label": `Stroke from ${pointName(...p)} to ${pointName(...q)}`}, grid);
      svgEl("line", {...coords, class: "is-line"}, group);
      svgEl("line", {...coords, class: "is-hit"}, group);
      const toggle = () => {
        drawn.has(id) ? drawn.delete(id) : drawn.add(id);
        update();
      };
      group.addEventListener("click", toggle);
      group.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          toggle();
        }
      });
      strokeNodes.set(id, group);
    }
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        svgEl("circle", {class: "history-demo-pd-point", cx: px(x), cy: py(y), r: 3}, grid);
      }
    }
    const clearButton = button("Clear", htmlEl("div", "history-demo-controls is-centred", left));

    const right = htmlEl("div", "history-demo-pd-demons", board);
    htmlEl("div", "history-demo-pd-heading", right).textContent = "Feature demons: count";
    const featureList = htmlEl("ul", "history-demo-pd-features", right);
    const featureNodes = FEATURES.map(({label, glyph}) => {
      const item = htmlEl("li", "", featureList);
      htmlEl("span", "history-demo-pd-glyph", item).textContent = glyph;
      htmlEl("span", "", item).textContent = label;
      const count = htmlEl("span", "history-demo-pd-count", item);
      return {item, count};
    });

    htmlEl("div", "history-demo-pd-heading", right).textContent = "Cognitive demons: shout (click one to draw its letter)";
    const tiles = htmlEl("div", "history-demo-pd-tiles", right);
    const tileNodes = new Map(Object.keys(LETTERS).map(letter => {
      const tile = htmlEl("button", "history-demo-pd-tile", tiles);
      tile.type = "button";
      tile.setAttribute("aria-label", `Draw the letter ${letter}`);
      htmlEl("span", "history-demo-pd-letter", tile).textContent = letter;
      const shout = htmlEl("span", "history-demo-pd-shout", tile);
      tile.addEventListener("click", () => {
        drawn = strokesOf(LETTERS[letter]);
        update();
      });
      return [letter, {tile, shout}];
    }));

    const decision = htmlEl("div", "history-demo-pd-decision", right);
    decision.setAttribute("aria-live", "polite");

    figure.prepend(...header("pandemonium"), board);

    // ---- update all the demons at the same time

    let drawn = strokesOf(LETTERS[START]);
    const article = letter => (AN.has(letter) ? "an" : "a");

    const update = () => {
      for (const [id, group] of strokeNodes) {
        group.classList.toggle("is-on", drawn.has(id));
        group.setAttribute("aria-pressed", drawn.has(id));
      }

      const counts = countFeatures(drawn);
      FEATURES.forEach(({key}, i) => {
        featureNodes[i].count.textContent = `×${counts[key]}`;
        featureNodes[i].item.classList.toggle("is-zero", counts[key] === 0);
      });

      const scores = Object.entries(TEMPLATES).map(([letter, template]) => [letter, similarity(counts, template)]);
      const best = Math.max(...scores.map(([, s]) => s));
      const winners = scores.filter(([, s]) => best > 0 && best - s < 1e-9).map(([letter]) => letter);
      for (const [letter, s] of scores) {
        const {tile, shout} = tileNodes.get(letter);
        // 0 to 5: how loud the demon shouts
        tile.dataset.level = s === 0 ? 0 : Math.max(1, Math.round(s * 5));
        tile.classList.toggle("is-winner", winners.includes(letter));
        shout.textContent = percent.format(s);
      }

      let says;
      if (!drawn.size) {
        says = "Draw something!";
      } else if (winners.length > 1) {
        says = `${winners.slice(0, -1).join(", ")} or ${winners.at(-1)}? I can’t decide.`;
      } else if (best > 0.999) {
        says = `It’s ${article(winners[0])} ${winners[0]}!`;
      } else if (best >= 0.6) {
        says = `Probably ${article(winners[0])} ${winners[0]}.`;
      } else {
        says = `Maybe ${article(winners[0])} ${winners[0]}? Not sure.`;
      }
      decision.textContent = `👑 Decision demon: “${says}”`;
    };

    clearButton.addEventListener("click", () => {
      drawn = new Set();
      update();
    });

    update();
  };

  // ---- 2017: self-attention. The words are in two columns: on the left, the word that looks; on the right, the words it looks at.
  // A pointer on (or a click on, or the focus on) a word on the left shows its weights: the lines and the colours on the right.
  // The weights are a softmax of hand-made scores: a word looks a little at itself and at its neighbours,
  // and much more at the words that it is linked with (`links`). The last word decides what "it" is.

  const attention = figure => {
    const WORDS = ["The", "mosquito", "could", "not", "escape", "the", "cage", "because", "it", "was", "too"];
    // the last word, and the word that "it" then refers to (an index in WORDS)
    const ENDINGS = [{word: "weak", referent: 1}, {word: "strong", referent: 6}];
    const LAST = WORDS.length;
    const IT = 8;
    // query word → {key word: score}; these scores replace the default scores below
    const links = referent => ({
      0: {1: 2},
      1: {0: 1, 4: 1.5},
      2: {3: 1, 4: 2},
      3: {2: 1, 4: 2},
      4: {1: 1.8, 6: 1.8, 3: 1},
      5: {6: 2},
      6: {5: 1, 4: 1.8},
      7: {4: 1.2, 8: 1.2},
      8: {[referent]: 3.5, [LAST]: 2},
      9: {8: 1.5, [LAST]: 1.5},
      10: {[LAST]: 2.5},
      [LAST]: {[referent]: 2.5, 8: 1.8, 10: 1}
    });
    // default scores: 1 for the word itself, less for words that are further away
    const SELF = 1;
    const DISTANCE = 0.4;
    // a weight below this gets no line and no colour
    const MIN_WEIGHT = 0.01;
    // the height of one row of words, in SVG units; the CSS gives each row the same height, and the SVG stretches to it
    const ROW = 10;

    const toggle = htmlEl("div", "history-demo-toggle");
    htmlEl("span", "", toggle).textContent = "Last word:";
    const endingButtons = ENDINGS.map(ending => button(ending.word, toggle));

    const columns = htmlEl("div", "history-demo-attention");
    htmlEl("div", "history-demo-attention-label", columns).textContent = "This word…";
    htmlEl("div", "", columns);
    htmlEl("div", "history-demo-attention-label", columns).textContent = "…looks at";
    const queryColumn = htmlEl("div", "history-demo-words is-query", columns);
    const lines = svgEl("svg", {class: "history-demo-lines", viewBox: `0 0 100 ${(LAST + 1) * ROW}`, preserveAspectRatio: "none", "aria-hidden": "true"}, columns);
    const keyColumn = htmlEl("div", "history-demo-words is-key", columns);

    const count = LAST + 1;
    const queries = Array.from({length: count}, (_, i) => {
      const token = button("", queryColumn);
      token.className = "history-demo-token";
      for (const type of ["click", "pointerenter", "focus"]) {
        token.addEventListener(type, () => {
          if (query !== i) {
            query = i;
            update();
          }
        });
      }
      return token;
    });
    const keys = Array.from({length: count}, () => htmlEl("span", "history-demo-token", keyColumn));
    const paths = Array.from({length: count}, (_, j) => svgEl("path", {"vector-effect": "non-scaling-stroke", "data-key": j}, lines));

    const readout = htmlEl("div", "history-demo-readout");
    readout.setAttribute("aria-live", "polite");

    figure.prepend(...header("attention"), toggle, columns, readout);

    let ending = ENDINGS[0];
    let query = IT;

    const wordAt = i => (i === LAST ? ending.word : WORDS[i]);
    const quoted = i => `“${wordAt(i)}”`;

    const weightsFor = q => {
      const linked = links(ending.referent)[q];
      const scores = Array.from({length: count}, (_, j) => (j in linked ? linked[j] : j === q ? SELF : -DISTANCE * Math.abs(j - q)));
      const exps = scores.map(Math.exp);
      const total = exps.reduce((a, b) => a + b, 0);
      return exps.map(e => e / total);
    };

    const update = () => {
      ENDINGS.forEach((e, i) => endingButtons[i].setAttribute("aria-pressed", e === ending));
      const weights = weightsFor(query);
      const max = Math.max(...weights);
      const y = i => (i + 0.5) * ROW;

      for (let j = 0; j < count; j++) {
        queries[j].textContent = wordAt(j);
        queries[j].setAttribute("aria-pressed", j === query);
        keys[j].textContent = wordAt(j);
        keys[j].dataset.level = weights[j] < MIN_WEIGHT ? 0 : 1 + Math.floor((4 * weights[j]) / max - 1e-9);
        // a curve from the query word to the key word; the stroke width is in pixels
        paths[j].setAttribute("d", `M 0 ${y(query)} C 50 ${y(query)} 50 ${y(j)} 100 ${y(j)}`);
        paths[j].setAttribute("stroke-width", weights[j] < MIN_WEIGHT ? 0 : 1 + 12 * weights[j]);
        paths[j].setAttribute("stroke-opacity", Math.min(1, 0.25 + 1.5 * weights[j]));
      }

      const ranked = weights.map((weight, j) => [weight, j]).filter(([, j]) => j !== query).sort((a, b) => b[0] - a[0]);
      readout.textContent = `${quoted(query)} looks most at ${quoted(ranked[0][1])} (${percent.format(ranked[0][0])}), then at ${quoted(ranked[1][1])} (${percent.format(ranked[1][0])}).`;
    };

    endingButtons.forEach((endingButton, i) => endingButton.addEventListener("click", () => {
      ending = ENDINGS[i];
      update();
    }));

    update();
  };

  // ---- 2022: chain-of-thought prompting. The same question with two prompts; the prompts are the same except for
  // the answer of the worked example, which shows the steps in the chain-of-thought prompt. The outputs are scripted.

  const cot = figure => {
    const EXAMPLE = "Q: A field team has 5 mosquito traps. It buys 2 boxes of traps, with 3 traps in each box. How many traps does it have now?\nA: ";
    const STEPS = "The team started with 5 traps. 2 boxes of 3 traps is 6 traps. 5 + 6 = 11. ";
    const EXAMPLE_ANSWER = "The answer is 11.";
    const QUESTION = "\n\nQ: The lab had 23 traps. It used 20 in the field and bought 6 more. How many traps does the lab have now?\nA:";
    const MODES = [
      {label: "Standard prompting", steps: false, output: "The answer is 27.", verdict: "✗ Wrong: 23 − 20 + 6 = 9", right: false},
      {
        label: "Chain-of-thought prompting",
        steps: true,
        output: "The lab had 23 traps. It used 20, so it had 23 − 20 = 3. It bought 6 more, so it has 3 + 6 = 9. The answer is 9.",
        verdict: "✓ Correct",
        right: true
      }
    ];
    const CHAR_MS = 28;
    const THINK_MS = 600;

    const toggle = htmlEl("div", "history-demo-toggle");
    const modeButtons = MODES.map(mode => button(mode.label, toggle));

    const panels = htmlEl("div", "history-demo-chat");
    htmlEl("div", "history-demo-chat-label", panels).textContent = "Prompt: one worked example, then the question";
    const prompt = htmlEl("div", "history-demo-prompt", panels);
    htmlEl("div", "history-demo-chat-label", panels).textContent = "Model output";
    const output = htmlEl("div", "history-demo-output", panels);
    output.setAttribute("aria-live", "polite");
    const typed = htmlEl("span", "", output);
    const caret = htmlEl("span", "history-demo-caret", output);
    caret.textContent = "▍";
    const verdict = htmlEl("span", "history-demo-verdict", output);

    const controls = htmlEl("div", "history-demo-controls is-centred");
    const againButton = button("Ask again", controls);

    figure.prepend(...header("cot"), toggle, panels, controls);

    let mode = MODES[0];
    let timer = 0;
    let seen = false;

    const showPrompt = () => {
      prompt.replaceChildren(EXAMPLE);
      if (mode.steps) {
        htmlEl("mark", "", prompt).textContent = STEPS;
      }
      prompt.append(EXAMPLE_ANSWER, QUESTION);
    };

    const finish = () => {
      typed.textContent = mode.output;
      caret.hidden = true;
      verdict.textContent = mode.verdict;
      verdict.className = `history-demo-verdict ${mode.right ? "is-right" : "is-wrong"}`;
      verdict.hidden = false;
    };

    // type the output one character at a time, after a short pause to "think"
    const ask = () => {
      clearTimeout(timer);
      showPrompt();
      modeButtons.forEach((modeButton, i) => modeButton.setAttribute("aria-pressed", MODES[i] === mode));
      if (reduceMotion) {
        finish();
        return;
      }
      typed.textContent = "";
      caret.hidden = false;
      verdict.hidden = true;
      let n = 0;
      const typeNext = () => {
        n++;
        typed.textContent = mode.output.slice(0, n);
        timer = n < mode.output.length ? setTimeout(typeNext, CHAR_MS) : setTimeout(finish, CHAR_MS);
      };
      timer = setTimeout(typeNext, THINK_MS);
    };

    modeButtons.forEach((modeButton, i) => modeButton.addEventListener("click", () => {
      mode = MODES[i];
      ask();
    }));
    againButton.addEventListener("click", ask);

    // the first answer types when the figure comes into view
    showPrompt();
    modeButtons.forEach((modeButton, i) => modeButton.setAttribute("aria-pressed", MODES[i] === mode));
    verdict.hidden = true;
    watchVisible(figure, isVisible => {
      if (isVisible && !seen) {
        seen = true;
        ask();
      }
    });
  };

  const DEMOS = {feedback, pandemonium, attention, cot};
  for (const figure of figures) {
    DEMOS[figure.dataset.demo]?.(figure);
  }
})();
