// What only Night Sky Atlas scenes use: a printed star chart in flat ink, drawn with lines, that turns between scenes.
const C = { night: "#14244F", ivory: "#F6ECD2", gold: "#E8C576", red: "#F0785A", blue: "#8FB4E8" };
const HUE = { sun: C.gold, tide: C.blue, ember: C.red, bone: C.ivory };
const POLE = { x: 504, y: 768 };

/** The same numbers every time for the same seed, so every frame agrees. */
function randomFrom(seed) {
  let s = (seed % 2147483646) + 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
const seedOf = (text) => [...text].reduce((sum, c) => (sum * 31 + c.codePointAt(0)) % 2147483646, 7);
const polar = (x, y, r, turn) => [x + r * Math.sin(turn * 2 * Math.PI), y - r * Math.cos(turn * 2 * Math.PI)];

function starPath(points, outer, inner) {
  return `M${Array.from({ length: points * 2 }, (_, i) => polar(0, 0, i % 2 ? inner : outer, i / (points * 2)).map((n) => n.toFixed(2)).join(" ")).join("L")}Z`;
}
/** A chart star. Large ones are cut like a compass rose, half of every point filled. Returns the part to animate. */
function star(parent, x, y, size, color = C.ivory) {
  const g = svg(svg(parent, "g", { transform: `translate(${x} ${y})` }), "g");
  if (size < 16) {
    svg(g, "path", { d: starPath(size < 7 ? 4 : 6, size, size * 0.42), fill: color });
    return g;
  }
  const points = 8;
  // Clears the lines behind small stars. Large ones may sit inside rings.
  svg(g, "circle", { r: size * (size < 60 ? 1.12 : 0.5), fill: C.night });
  for (let i = 0; i < points; i++) {
    const long = i % 2 ? 0.66 : 1;
    const tip = polar(0, 0, size * long, i / points), left = polar(0, 0, size * 0.32, (i - 0.5) / points), right = polar(0, 0, size * 0.32, (i + 0.5) / points);
    svg(g, "path", { d: `M0 0L${left}L${tip}Z`, fill: color });
    svg(g, "path", { d: `M0 0L${right}L${tip}Z`, fill: C.night, stroke: color, "stroke-width": Math.max(1.5, size / 40), "stroke-linejoin": "round" });
  }
  return g;
}
const twinkle = (tl, target, at, vars = {}) => tl.fromTo(target, { scale: 0, rotation: -40, transformOrigin: "50% 50%" }, { scale: 1, rotation: 0, duration: 0.5, ease: "back.out(1.8)", ...vars }, at);

/** Inks a line from its start to its end. */
function ink(tl, parent, d, at, duration, attrs = {}) {
  const line = svg(parent, "path", { d, stroke: C.gold, "stroke-width": 3, "stroke-linejoin": "round", pathLength: 1, "stroke-dasharray": "1 1", ...attrs });
  tl.fromTo(line, { strokeDashoffset: 1.001 }, { strokeDashoffset: 0, duration, ease: "power1.inOut" }, at);
  return line;
}
const through = (points) => `M${points.map((p) => p.join(" ")).join("L")}`;
const circle = (x, y, r) => `M${x} ${y - r}A${r} ${r} 0 1 1 ${x - 0.01} ${y - r}Z`;
/** A wedge between two radii. Turns are fractions of a circle, clockwise from the top. */
function wedge(x, y, inner, outer, from, to) {
  const large = to - from > 0.5 ? 1 : 0, [a, b, c, d] = [polar(x, y, outer, from), polar(x, y, outer, to), polar(x, y, inner, to), polar(x, y, inner, from)];
  return `M${a}A${outer} ${outer} 0 ${large} 1 ${b}L${c}A${inner} ${inner} 0 ${large} 0 ${d}Z`;
}
/** Engraver's shading: fine parallel lines at an angle. */
function hatch(parent, id, color, gap, angle, width = 2) {
  const p = svg(parent, "pattern", { id, width: gap, height: gap, patternUnits: "userSpaceOnUse", patternTransform: `rotate(${angle})` });
  svg(p, "rect", { width: gap, height: width, fill: color });
  return `url(#${id})`;
}

/** One line across the top of a scene, shrunk to fit. */
function headline(rise, stage, text, max, at, cls = "") {
  const box = add(stage, "div", `col ${cls}`);
  fit(add(box, "p", "title", text), max);
  rise(box, at);
}

/** Counts up to a number, sized for where it lands. */
function countUp(tl, el, value, at, max, width = 768, d = 1.3) {
  el.textContent = num(value);
  fit(el, max, width);
  tl.fromTo(el, { textContent: 0 }, { textContent: value, modifiers: { textContent: (n) => num(parseFloat(n)) }, duration: d, ease: "power2.out" }, at);
}

/** Every day of the year as a ray around a ring, longer for more minutes. */
function dayRing(tl, parent, { x, y, inner, reach, at, seconds, labels }) {
  const days = YEAR.days, max = Math.max(...days), months = "JFMAMJJASOND";
  for (const r of [inner - 8, inner + reach + 8]) ink(tl, parent, circle(x, y, r), at, 0.7, { "stroke-width": 2 });
  let day = 0;
  for (let m = 0; m < 12; m++) {
    const g = svg(parent, "g"), length = new Date(Date.UTC(YEAR.year, m + 1, 0)).getUTCDate();
    svg(g, "path", { d: through([polar(x, y, inner - 8, day / days.length), polar(x, y, inner + reach + 8, day / days.length)]), stroke: C.gold, "stroke-width": 1.5, "stroke-opacity": 0.6 });
    if (labels) {
      const [tx, ty] = polar(x, y, inner + reach + 36, (day + length / 2) / days.length);
      svg(g, "text", { x: tx, y: ty + 11, "text-anchor": "middle", fill: C.gold, "font-size": 34, "font-weight": 700, "font-family": "EB Garamond Local" }).textContent = months[m];
    }
    for (let d = 0; d < length; d++, day++) {
      const minutes = days[day] ?? 0, turn = (day + 0.5) / days.length;
      if (!minutes) continue;
      svg(g, "path", { d: through([polar(x, y, inner, turn), polar(x, y, inner + reach * (0.18 + 0.82 * Math.sqrt(minutes / max)), turn)]), stroke: minutes === max ? C.red : C.ivory, "stroke-width": (minutes === max ? 5.2 : 3.4) * (inner / 215) });
    }
    tl.fromTo(g, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "none" }, at + 0.3 + (m * seconds) / 12);
  }
}

/** The chart itself: circles, hour lines, stars and a stippled Milky Way, turning around the pole. */
function chart(tl) {
  const sky = document.querySelector("#sky"), size = 2640, half = size / 2, rand = randomFrom(YEAR.year);
  const wheel = svg(sky, "svg", { width: size, height: size, viewBox: `${-half} ${-half} ${size} ${size}`, fill: "none", style: `position:absolute;left:${POLE.x - half}px;top:${POLE.y - half}px` });
  const lines = svg(wheel, "g", { stroke: C.blue, "stroke-opacity": 0.24, "stroke-width": 2 });
  for (let r = 180; r < half; r += 190) svg(lines, "circle", { r });
  for (let i = 0; i < 24; i++) svg(lines, "path", { d: through([polar(0, 0, i % 2 ? 370 : 180, i / 24), polar(0, 0, half, i / 24)]) });
  // The ecliptic, off centre as on real charts.
  svg(lines, "circle", { cx: 150, cy: 60, r: 700, "stroke-dasharray": "18 12", stroke: C.gold, "stroke-opacity": 0.35 });
  let dots = "";
  for (let i = 0; i < 1500; i++) {
    const along = (rand() - 0.5) * size, off = (rand() + rand() + rand() - 1.5) * 300 + Math.sin(along / 330) * 80 + 330;
    dots += `M${along.toFixed(1)} ${(off + along * 0.35).toFixed(1)}h.01`;
  }
  svg(wheel, "path", { d: dots, stroke: C.blue, "stroke-opacity": 0.5, "stroke-width": 3, "stroke-linecap": "round" });
  const field = svg(wheel, "g", { "fill-opacity": 0.55 });
  for (let i = 0; i < 260; i++) star(field, (rand() - 0.5) * size, (rand() - 0.5) * size, 3 + 6 * rand() ** 3, rand() > 0.8 ? C.gold : C.ivory);

  // Drifts while a scene is up, and makes a larger turn across each change of scene.
  let start = 0, angle = 0;
  const turnTo = (by, from, to, ease) => {
    tl.fromTo(wheel, { rotation: angle }, { rotation: (angle -= by), duration: to - from, ease, immediateRender: from === 0 }, from);
  };
  scenes.forEach((s, i) => {
    const end = start + s.seconds, last = i === scenes.length - 1;
    turnTo(s.seconds / 2, i ? start + 0.5 : 0, last ? end : end - 0.5, "none");
    if (!last) turnTo(30, end - 0.5, end + 0.5, "power2.inOut");
    start = end;
  });
}

/** The ground the sky turns above: three engraved hills and a house with a light on. */
function land() {
  const view = canvasSvg(document.querySelector("#sky"));
  const hill = (top, height, wave, shift, opacity) => {
    const at = (x) => top - height * Math.sin(x / wave + shift);
    const curve = (drop, from = 0, to = 1080) => through(Array.from({ length: 37 }, (_, i) => from + ((to - from) * i) / 36).map((x) => [x.toFixed(1), (at(x) + drop).toFixed(1)]));
    svg(view, "path", { d: `${curve(0)}L1080 1920L0 1920Z`, fill: C.night });
    svg(view, "path", { d: curve(0), stroke: C.gold, "stroke-width": 4, "stroke-opacity": opacity });
    // Lines open up away from the ridge, as an engraver shades a slope.
    for (let i = 1, drop = 9; drop < 330; i++, drop += 8 + i * 1.6) svg(view, "path", { d: curve(drop), stroke: C.gold, "stroke-width": 2, "stroke-opacity": opacity * 0.5, "stroke-dasharray": `${90 + i * 23} ${10 + i * 7}` });
    return at;
  };
  hill(1590, 62, 210, 0.6, 0.45);
  const near = hill(1668, 46, 260, 3.4, 0.7);
  const x = 742, y = near(x) + 8;
  svg(view, "path", { d: `M${x - 40} ${y}V${y - 46}L${x} ${y - 82}L${x + 40} ${y - 46}V${y}ZM${x + 18} ${y - 66}V${y - 92}H${x + 30} V${y - 55}`, fill: C.night, stroke: C.gold, "stroke-width": 4, "stroke-linejoin": "round" });
  svg(view, "rect", { x: x - 14, y: y - 40, width: 26, height: 24, fill: C.gold });
  for (const [tx, size] of [[640, 1], [604, 0.72], [838, 0.85]]) {
    const ty = near(tx) + 6;
    svg(view, "path", { d: `M${tx} ${ty}V${ty - 30 * size}M${tx - 26 * size} ${ty - 26 * size}L${tx} ${ty - 120 * size}L${tx + 26 * size} ${ty - 26 * size}Z`, fill: C.night, stroke: C.gold, "stroke-width": 4, "stroke-linejoin": "round" });
  }
  hill(1772, 30, 330, 1.2, 0.95);
}

/** The printed edge: a scale of alternating bars between two rules. */
function plate() {
  const edge = canvasSvg(document.querySelector("#root"));
  edge.style.zIndex = 50;
  svg(edge, "path", { d: "M0 0H1080V1920H0ZM66 66V1854H1014V66Z", fill: C.night, "fill-rule": "evenodd" });
  for (const [inset, width] of [[28, 4], [66, 2]]) svg(edge, "rect", { x: inset, y: inset, width: 1080 - inset * 2, height: 1920 - inset * 2, stroke: C.gold, "stroke-width": width });
  for (const y of [47, 1873]) svg(edge, "path", { d: `M66 ${y}H1014`, stroke: C.gold, "stroke-width": 12, "stroke-dasharray": `${948 / 25} ${948 / 25}` });
  for (const x of [47, 1033]) svg(edge, "path", { d: `M${x} 66V1854`, stroke: C.gold, "stroke-width": 12, "stroke-dasharray": `${1788 / 47} ${1788 / 47}` });
  for (const x of [47, 1033]) for (const y of [47, 1873]) star(edge, x, y, 15, C.gold);
}

const THEME = {
  fonts: ["400 80px 'EB Garamond Local'", "700 40px 'EB Garamond Local'"],
  background(tl) {
    chart(tl);
    land();
    plate();
  },
  /** The scene turns away with the chart. */
  leave: (stage, tl, end) => tl.to(stage, { rotation: -12, opacity: 0, transformOrigin: `${POLE.x}px ${POLE.y}px`, duration: 0.4, ease: "power2.in" }, end - 0.4),
};
