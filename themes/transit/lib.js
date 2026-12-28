// What only Transit Map scenes use: every scene is a stop on one line, and the whole map moves past a train that stays put.
const C = { ink: "#15171C", paper: "#F4F5F1", red: "#E1251B", blue: "#0057B8", yellow: "#FFC600", green: "#00843D", purple: "#7A3FA0" };
const LINES = [C.red, C.blue, C.yellow, C.green, C.purple];
const HUE = { sun: "#E08A00", tide: "#00839E", ember: C.red, bone: C.purple };
const HOP = 1500, TRACK = 1500, STOP = 504;

const line = (parent, d, color, width = 28, attrs = {}) => svg(parent, "path", { d, stroke: color, "stroke-width": width, "stroke-linejoin": "round", "stroke-linecap": "round", ...attrs });
/** Draws a line from its start to its end. */
function run(tl, parent, d, color, at, duration, width = 28) {
  const el = line(parent, d, color, width, { pathLength: 1, "stroke-dasharray": "1 1.2" });
  // A round end would show as a dot before the line starts.
  tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.01 }, at);
  tl.fromTo(el, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration, ease: "power2.inOut" }, at);
  return el;
}
/** A stop: a ring on the line. Returns the part to animate. */
function stop(parent, x, y, r = 20, fill = "#fff") {
  const g = svg(svg(parent, "g", { transform: `translate(${x} ${y})` }), "g");
  svg(g, "circle", { r, fill, stroke: C.ink, "stroke-width": r * 0.42 });
  return g;
}
const pop = (tl, target, at, d = 0.35) => tl.fromTo(target, { scale: 0, transformOrigin: "50% 50%" }, { scale: 1, duration: d, ease: "back.out(2)" }, at);

/** Every scene pulls in from the right as the map arrives. */
function arrive(stage, tl, at) {
  const body = add(stage, "div", "fill");
  if (at > 0) tl.fromTo(body, { x: 1080 }, { x: 0, duration: 0.4, ease: "power2.out" }, at);
  return body;
}
/** The black sign over a scene. */
function sign(parent, text) {
  fit(add(add(parent, "div", "sign"), "p", "", text, { fontWeight: 700, letterSpacing: "-0.025em", lineHeight: 1.2 }), 68, 768);
}

/** The map behind everything. Lines only cross in the gaps between two stops, so they never run behind text. */
function map(tl) {
  const world = add(document.querySelector("#sky"), "div", "", "", { position: "absolute", left: "0", top: "0" }), width = scenes.length * HOP + 1200;
  const view = svg(world, "svg", { width, height: 1920, viewBox: `0 0 ${width} 1920`, fill: "none" });
  // For each line, its height at every stop.
  const heights = [[1600, 130, 1700], [1800, 1600, 60, 1600], [1700, 1800, 1600, 130, 1800]];
  heights.forEach((at, n) => {
    let d = `M-60 ${at[0]}`;
    for (let i = 0; i < scenes.length + 1; i++) {
      const from = at[i % at.length], to = at[(i + 1) % at.length], x = i * HOP + 1130 + n * 90, bend = Math.min(70, Math.abs(to - from) / 2), way = Math.sign(to - from);
      if (way) d += `H${x}L${x + bend} ${from + way * bend}V${to - way * bend}L${x + bend * 2} ${to}`;
    }
    line(view, `${d}H${width}`, LINES[n + 1], 28);
    for (let i = 0; i < scenes.length; i++) for (const x of [150, 850]) stop(view, i * HOP + x + n * 40, at[i % at.length], 12);
  });
  line(view, `M-60 ${TRACK}H${width}`, C.red, 34);
  scenes.forEach((s, i) => {
    stop(view, i * HOP + STOP, TRACK, 30);
    svg(view, "text", { x: i * HOP + STOP, y: TRACK - 84, "text-anchor": "middle", fill: C.ink, "font-size": 44, "font-weight": 800, "letter-spacing": -1, "font-family": "Figtree Local" }).textContent = s.title;
  });
  let end = 0;
  scenes.slice(0, -1).forEach((s, i) => {
    end += s.seconds;
    tl.fromTo(world, { x: -i * HOP }, { x: -(i + 1) * HOP, duration: 0.8, ease: "power2.inOut", immediateRender: false }, end - 0.4);
  });
  train(tl);
}
/** Waits at each stop and leans a little on the way to the next. */
function train(tl) {
  const view = canvasSvg(document.querySelector("#sky")), car = svg(svg(view, "g", { transform: `translate(${STOP} ${TRACK})` }), "g");
  svg(car, "rect", { x: -150, y: -34, width: 300, height: 68, rx: 26, fill: C.ink });
  for (let i = 0; i < 4; i++) svg(car, "rect", { x: -118 + i * 54, y: -16, width: 40, height: 26, rx: 5, fill: "#fff" });
  svg(car, "path", { d: "M104 -16H116Q132 -14 134 10H104Z", fill: C.yellow });
  tl.fromTo(car, { x: -900 }, { x: 0, duration: 1.1, ease: "power3.out" }, 0);
  let end = 0;
  scenes.slice(0, -1).forEach((s) => {
    end += s.seconds;
    tl.to(car, { x: 60, duration: 0.4, ease: "power2.in" }, end - 0.4).to(car, { x: 0, duration: 0.5, ease: "power2.out" }, end);
  });
}

const THEME = {
  fonts: ["700 40px 'Figtree Local'", "800 80px 'Figtree Local'"],
  background: (tl) => map(tl),
  leave: (stage, tl, end) => tl.fromTo(stage, { x: 0 }, { x: -1080, duration: 0.4, ease: "power2.in", immediateRender: false }, end - 0.4),
};
