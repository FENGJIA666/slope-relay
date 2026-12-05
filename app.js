"use strict";

const byId = (id) => document.getElementById(id);
const lines = {
  rising: { slope: 2, intercept: 1, start: 1, target: 4 },
  falling: { slope: -1, intercept: 4, start: 0, target: 3 },
  gentle: { slope: 0.5, intercept: 1, start: 0, target: 4 },
  level: { slope: 0, intercept: 3, start: 0, target: 3 },
};
const availableX = Array.from({ length: 8 }, (_, i) => i - 2);
const targetXs = [...availableX, 6];
const item = { line: "rising", p: null, q: null, target: 4 };
let cursor = 1;
let solving = false;
let checked = false;
const yAt = (x) => lines[item.line].slope * x + lines[item.line].intercept;
const printed = (n) => String(Object.is(n, -0) ? 0 : n).replace("-", "−");
const spoken = (n) => String(n).replace("-", "negative ");
const pair = (x) => "(" + printed(x) + ", " + printed(yAt(x)) + ")";
const pointSpeech = (x) => "x " + spoken(x) + ", y " + spoken(yAt(x));
const show = (id, visible) => {
  byId(id).hidden = !visible;
};
const setText = (id, value) => {
  byId(id).textContent = value;
};
const say = (text) => {
  setText("status", text);
};
const challengeKey = () =>
  ["1", item.line, item.p, item.q, item.target].join(".");
const memoryKey = () => "slope-relay:answer:" + challengeKey();

function decodeRelay(hash) {
  const match =
    /^#r=1\.(rising|falling|gentle|level)\.(-?[0-9]+)\.(-?[0-9]+)\.(-?[0-9]+)$/.exec(
      hash,
    );
  if (!match) return null;
  const [p, q, target] = match.slice(2).map(Number);
  if (
    !availableX.includes(p) ||
    !availableX.includes(q) ||
    !targetXs.includes(target)
  )
    return null;
  if (p === q || p === target || q === target) return null;
  return { line: match[1], p, q, target };
}

function readNumber(value) {
  const input = value.trim().replace(/[−–]/g, "-").replace(/\s+/g, "");
  const simple = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
  const glyphs = { "½": 0.5, "¼": 0.25, "¾": 0.75 };
  if (Object.hasOwn(glyphs, input.replace(/^[+-]/, ""))) {
    return (
      (input.startsWith("-") ? -1 : 1) * glyphs[input.replace(/^[+-]/, "")]
    );
  }
  const part = input.split("/");
  if (part.length > 2 || !part.every((s) => simple.test(s))) return NaN;
  const result = Number(part[0]) / (part.length === 2 ? Number(part[1]) : 1);
  return Number.isFinite(result) ? result : NaN;
}

function problemMath() {
  const rise = yAt(item.q) - yAt(item.p);
  const run = item.q - item.p;
  const slope = rise / run;
  return {
    rise,
    run,
    slope,
    answer: yAt(item.p) + slope * (item.target - item.p),
  };
}

function updatePoints() {
  for (const label of ["p", "q"]) {
    const x = item[label];
    const pinned = x !== null;
    setText(
      label + "-value",
      pinned ? pair(x) : label === "p" ? "First point" : "Second point",
    );
    byId(label + "-value").classList.toggle("pinned", pinned);
    setText(label + "-status", pinned ? "Pinned" : "To pin");
  }
  const next = item.p === null ? "P" : "Q";
  setText(
    "pin-point",
    item.p !== null && item.q !== null ? "Move Q" : "Pin " + next,
  );
  byId("copy-link").disabled = item.p === null || item.q === null;
  show("reset-points", item.p !== null);
  const allowed = targetXs.filter((x) => x !== item.p && x !== item.q);
  if (!allowed.includes(item.target)) {
    item.target =
      allowed.find((x) => x > Math.max(item.p ?? -3, item.q ?? -3)) ??
      allowed.at(-1);
  }
  byId("target-x").replaceChildren(
    ...allowed.map((x) => new Option(printed(x), String(x))),
  );
  byId("target-x").value = String(item.target);
}

function moveCursor(to) {
  cursor = Math.max(availableX[0], Math.min(availableX.at(-1), to));
  setText("cursor-coords", pair(cursor));
  byId("graph-control").setAttribute("aria-valuenow", cursor);
  byId("graph-control").setAttribute("aria-valuetext", pointSpeech(cursor));
  drawGraph();
}

function pin() {
  if (item.p !== null && cursor === item.p) {
    say("Choose a different x for Q. Move one step left or right.");
    return;
  }
  const key = item.p === null ? "p" : "q";
  item[key] = cursor;
  show("share-output", false);
  updatePoints();
  drawGraph();
  say(
    "Point " +
      key.toUpperCase() +
      " pinned at " +
      pointSpeech(cursor) +
      ". " +
      (key === "p"
        ? "Move to your second point."
        : "Choose the target x or copy your relay link."),
  );
}

function configureLine(name) {
  Object.assign(item, {
    line: name,
    p: null,
    q: null,
    target: lines[name].target,
  });
  byId("line-select").value = name;
  show("share-output", false);
  updatePoints();
  moveCursor(lines[name].start);
}

function graphMarker(x, label, shape) {
  const cx = px(x),
    cy = py(yAt(x));
  const color = { p: "#e5ff86", q: "#fffaf0", r: "#ffd6a5" }[shape];
  const glyph =
    shape === "p"
      ? '<circle r="7"/>'
      : shape === "q"
        ? '<rect x="-7" y="-7" width="14" height="14" rx="1"/>'
        : '<path d="m0 -9 9 9 -9 9 -9 -9z"/>';
  const tagY = cy < 43 ? 22 : -12;
  return (
    '<g transform="translate(' +
    cx +
    " " +
    cy +
    ')"><g fill="' +
    color +
    '" stroke="#122951" stroke-width="2">' +
    glyph +
    '</g><text x="10" y="' +
    tagY +
    '" font-size="16" font-weight="700" fill="' +
    color +
    '" stroke="#254c9b" stroke-width="4" paint-order="stroke">' +
    label +
    "</text></g>"
  );
}

const plotBox = {
  left: 34,
  right: 610,
  top: 15,
  bottom: 278,
  xMin: -3,
  xMax: 7,
  yMin: -5,
  yMax: 14,
};
function px(x) {
  return (
    plotBox.left +
    ((x - plotBox.xMin) * (plotBox.right - plotBox.left)) /
      (plotBox.xMax - plotBox.xMin)
  );
}
function py(y) {
  return (
    plotBox.bottom -
    ((y - plotBox.yMin) * (plotBox.bottom - plotBox.top)) /
      (plotBox.yMax - plotBox.yMin)
  );
}
function line(x1, y1, x2, y2, attributes) {
  return (
    '<line x1="' +
    x1 +
    '" y1="' +
    y1 +
    '" x2="' +
    x2 +
    '" y2="' +
    y2 +
    '" ' +
    attributes +
    "/>"
  );
}
function tick(x, y, label, anchor = "middle") {
  return (
    '<text x="' +
    x +
    '" y="' +
    y +
    '" text-anchor="' +
    anchor +
    '" font-size="14" fill="#e4edff" stroke="#254c9b" stroke-width="3" paint-order="stroke">' +
    label +
    "</text>"
  );
}

function drawGraph() {
  const box = plotBox;
  const grid = 'stroke="#c2d4ff" stroke-opacity=".24" stroke-width=".85"';
  const axis = 'stroke="#dbe8ff" stroke-width="1.8"';
  const g = [
    '<defs><clipPath id="plot-window"><rect x="34" y="15" width="576" height="263"/></clipPath></defs>',
  ];
  for (let x = box.xMin; x <= box.xMax; x++)
    g.push(line(px(x), box.top, px(x), box.bottom, grid));
  for (let y = box.yMin; y <= box.yMax; y++)
    g.push(line(box.left, py(y), box.right, py(y), grid));
  g.push(
    line(box.left, py(0), box.right + 6, py(0), axis),
    line(px(0), box.bottom, px(0), box.top - 5, axis),
  );
  g.push(
    '<path d="m' +
      (box.right + 2) +
      " " +
      (py(0) - 4) +
      " 5 4 -5 4 M" +
      (px(0) - 4) +
      " " +
      (box.top - 1) +
      ' l4 -5 4 5" fill="none" stroke="#e5efff" stroke-width="1.6"/>',
  );
  for (let x = -2; x <= 6; x++) {
    if (x !== 0) g.push(tick(px(x), py(0) + 17, printed(x)));
  }
  for (let y = -4; y <= 12; y += 2) {
    if (y !== 0) g.push(tick(px(0) - 9, py(y) + 4, printed(y), "end"));
  }
  g.push(
    tick(px(0) - 7, py(0) + 16, "0", "end"),
    tick(box.right + 14, py(0) + 4, "x"),
    tick(px(0) + 11, box.top + 2, "y"),
  );
  let start = box.xMin,
    end = box.xMax;
  if (solving && !checked) {
    start = Math.min(item.p, item.q);
    end = Math.max(item.p, item.q);
  }
  g.push('<g clip-path="url(#plot-window)">');
  if (solving)
    g.push(
      line(
        px(item.target),
        box.top,
        px(item.target),
        box.bottom,
        'stroke="#f5cf9a" stroke-width="1.7" stroke-dasharray="4 6"',
      ),
    );
  g.push(
    line(
      px(start),
      py(yAt(start)),
      px(end),
      py(yAt(end)),
      'stroke="#e5ff86" stroke-width="3.8" stroke-linecap="round"',
    ),
  );
  if (!solving) {
    for (const x of availableX)
      g.push(
        '<circle cx="' +
          px(x) +
          '" cy="' +
          py(yAt(x)) +
          '" r="3.1" fill="#dff0b0"/>',
      );
  }
  g.push("</g>");
  if (item.p !== null) g.push(graphMarker(item.p, "P", "p"));
  if (item.q !== null) g.push(graphMarker(item.q, "Q", "q"));
  if (solving && checked) g.push(graphMarker(item.target, "R", "r"));
  if (solving && !checked)
    g.push(
      '<g transform="translate(' +
        px(item.target) +
        " " +
        (box.bottom + 11) +
        ')"><rect x="-26" y="-10" width="52" height="19" rx="5" fill="#ffdcac"/><text y="4" text-anchor="middle" fill="#15264a" font-size="12" font-weight="700">x = ' +
        printed(item.target) +
        "</text></g>",
    );
  if (!solving)
    g.push(
      '<circle cx="' +
        px(cursor) +
        '" cy="' +
        py(yAt(cursor)) +
        '" r="12" fill="none" stroke="#fff9dc" stroke-width="1.8" stroke-dasharray="3 2"/>',
    );
  byId("plot").innerHTML =
    '<g font-family="ui-monospace, Menlo, monospace">' + g.join("") + "</g>";
}

function persistAnswer(reviewState) {
  try {
    localStorage.setItem(
      memoryKey(),
      JSON.stringify({
        slope: byId("slope-answer").value,
        y: byId("y-answer").value,
        review: reviewState,
      }),
    );
  } catch {
    /* Predictions still work when this browser disables storage. */
  }
}

function checkPrediction(focusFeedback) {
  const slopeInput = byId("slope-answer"),
    yInput = byId("y-answer");
  const slope = readNumber(slopeInput.value),
    y = readNumber(yInput.value);
  const math = problemMath();
  const slopeOK = slope === math.slope,
    yOK = y === math.answer;
  checked = slopeOK && yOK;
  const feedback = byId("feedback");
  feedback.hidden = false;
  feedback.classList.toggle("error", !checked);
  const heading = document.createElement("h3");
  const body = document.createElement("p");
  if (checked) {
    heading.textContent = "You landed on " + pair(item.target) + "!";
    body.textContent =
      "From P to Q, the change in y is " +
      printed(math.rise) +
      " and the change in x is " +
      printed(math.run) +
      ".";
  } else {
    heading.textContent = "Give it another go.";
    if (!Number.isFinite(slope) || !Number.isFinite(y))
      body.textContent =
        "Enter a number in each box. Decimals and fractions like 1/2 work too.";
    else if (!slopeOK && !yOK)
      body.textContent =
        "Use the change in y divided by the change in x. Then step from P to the target x with that slope.";
    else if (!slopeOK)
      body.textContent =
        "Your y value lands on the line. Recheck the slope using change in y divided by change in x.";
    else
      body.textContent =
        "Your slope is right. Start from P and count how far the target x is from it.";
  }
  feedback.replaceChildren(heading, body);
  if (checked) {
    const formula = document.createElement("span");
    formula.className = "math-work";
    formula.textContent =
      "Slope = " +
      printed(math.rise) +
      " / " +
      printed(math.run) +
      " = " +
      printed(math.slope) +
      "  ·  y = " +
      printed(math.answer);
    feedback.append(formula);
  }
  slopeInput.setAttribute("aria-invalid", String(!slopeOK));
  yInput.setAttribute("aria-invalid", String(!yOK));
  drawGraph();
  if (focusFeedback) {
    persistAnswer(true);
    feedback.focus();
    say(heading.textContent + " " + body.textContent);
  }
}

function showPage() {
  const parsed = decodeRelay(location.hash);
  solving = parsed !== null;
  document.body.classList.toggle("solving", solving);
  checked = false;
  show("setter", !solving);
  show("solver", solving);
  show("explorer", !solving);
  show("solve-legend", solving);
  show("feedback", false);
  show("share-output", false);
  say("");
  const title = solving ? "Catch a relay" : "Make a relay";
  byId("page-title").replaceChildren(
    document.createTextNode(title),
    Object.assign(document.createElement("span"), { textContent: "." }),
  );
  document.title = "Slope Relay · " + title;
  setText("role-label", solving ? "Role B · Solver" : "Role A · Setter");
  setText(
    "intro-copy",
    solving
      ? "Your partner picked two points. Where will the line go next?"
      : "Pick two points on a line. Pass your partner a third point to predict.",
  );
  setText("relay-heading", solving ? "Your prediction" : "Your handoff");
  if (!solving) {
    configureLine("rising");
    if (location.hash.startsWith("#r="))
      say("This relay link is incomplete. You can build a new relay here.");
    return;
  }
  Object.assign(item, parsed);
  for (const letter of ["p", "q"]) {
    setText("under-" + letter, pair(item[letter]));
    setText("spoken-" + letter, pointSpeech(item[letter]));
  }
  setText("question", "When x = " + printed(item.target) + ", what will y be?");
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(memoryKey()) || "null");
  } catch {
    saved = null;
  }
  for (const [id, key] of [
    ["slope-answer", "slope"],
    ["y-answer", "y"],
  ]) {
    byId(id).value = typeof saved?.[key] === "string" ? saved[key] : "";
    byId(id).removeAttribute("aria-invalid");
  }
  if (saved?.review) checkPrediction(false);
  else drawGraph();
}

async function copyRelay() {
  if (item.p === null || item.q === null) return;
  const uri = new URL(location.href);
  uri.hash = "r=" + challengeKey();
  const link = uri.href;
  byId("relay-url").value = link;
  byId("open-relay").href = link;
  show("share-output", true);
  try {
    await navigator.clipboard.writeText(link);
    say("Relay link copied. Pass it to your partner.");
  } catch {
    byId("relay-url").focus();
    byId("relay-url").select();
    say("Your relay link is selected. Use your browser’s Copy command.");
  }
}

byId("line-select").addEventListener("change", (e) => {
  configureLine(e.target.value);
  say(
    "Line changed. Cursor at " +
      pointSpeech(cursor) +
      ". Pin your first point.",
  );
});
byId("reset-points").addEventListener("click", () => {
  configureLine(item.line);
  byId("graph-control").focus();
  say("Pins cleared. Choose point P.");
});
byId("target-x").addEventListener("change", (e) => {
  item.target = Number(e.target.value);
  show("share-output", false);
  say("Target x is " + spoken(item.target) + ".");
});
byId("pin-point").addEventListener("click", pin);
byId("prev-point").addEventListener("click", () => {
  moveCursor(cursor - 1);
  say("Cursor at " + pointSpeech(cursor) + ".");
});
byId("next-point").addEventListener("click", () => {
  moveCursor(cursor + 1);
  say("Cursor at " + pointSpeech(cursor) + ".");
});
byId("graph-control").addEventListener("keydown", (e) => {
  const keys = {
    ArrowLeft: cursor - 1,
    ArrowDown: cursor - 1,
    ArrowRight: cursor + 1,
    ArrowUp: cursor + 1,
    Home: availableX[0],
    End: availableX.at(-1),
  };
  if (Object.hasOwn(keys, e.key)) {
    e.preventDefault();
    moveCursor(keys[e.key]);
  } else if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    pin();
  }
});
byId("plot").addEventListener("click", (e) => {
  if (solving) return;
  const svg = byId("plot");
  const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    svg.getScreenCTM().inverse(),
  );
  const nearest = Math.round(
    plotBox.xMin +
      ((pos.x - plotBox.left) * (plotBox.xMax - plotBox.xMin)) /
        (plotBox.right - plotBox.left),
  );
  if (!availableX.includes(nearest) || Math.abs(pos.y - py(yAt(nearest))) > 24)
    return;
  moveCursor(nearest);
  pin();
});
byId("copy-link").addEventListener("click", copyRelay);
byId("prediction").addEventListener("submit", (e) => {
  e.preventDefault();
  checkPrediction(true);
});
for (const id of ["slope-answer", "y-answer"])
  byId(id).addEventListener("input", () => {
    if (checked) {
      checked = false;
      drawGraph();
    }
    show("feedback", false);
    say("");
    for (const input of ["slope-answer", "y-answer"])
      byId(input).removeAttribute("aria-invalid");
    persistAnswer(false);
  });
byId("help-open").addEventListener("click", () => byId("guide").showModal());
byId("help-close").addEventListener("click", () => byId("guide").close());
document.querySelector(".skip").addEventListener("click", (e) => {
  e.preventDefault();
  byId("lesson").focus();
});
window.addEventListener("hashchange", () => {
  showPage();
  byId("lesson").focus();
});
showPage();
