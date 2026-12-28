// What only Bookshelf scenes use: every scene is a tall compartment of one bookcase, and the camera moves down past full shelves to the next.
const C = { cream: "#F6EAD0", brass: "#E0B252", ink: "#231A12", oak: "#A8703A", dark: "#6E4320", page: "#F7EDD8" };
const SPINES = ["#8A2F2C", "#2B4668", "#C98F2E", "#6F7A42", "#E2D0A6", "#2F7772", "#B9582D", "#4A2F4E"];
const HUE = { sun: "#A86A12", tide: "#1F6470", ember: "#8E2F22", bone: "#4A3A66" };
// Where the books of a scene stand, and how far down the next compartment is.
const BOARD = 1250, DROP = 3200, MOVE = 0.5;
const isPale = (color) => color === SPINES[4];

/** One spine that stands on `base`, with bands across it. */
function spine(parent, x, base, w, h, color, rand) {
  const g = svg(parent, "g"), band = isPale(color) ? C.dark : C.brass, y = base - h;
  svg(g, "rect", { x, y, width: w, height: h, rx: Math.min(4, w / 5), fill: color });
  if (w > 9) {
    svg(g, "rect", { x: x + w * 0.14, y: y + 2, width: w * 0.12, height: h - 2, fill: "#fff", "fill-opacity": 0.14 });
    svg(g, "rect", { x: x + w * 0.84, y, width: w * 0.16, height: h, fill: "#000", "fill-opacity": 0.22 });
  }
  const kind = rand();
  for (const at of kind < 0.4 ? [0.1, 0.15, 0.84] : kind < 0.75 ? [0.2, 0.8] : [0.88]) svg(g, "rect", { x, y: y + h * at, width: w, height: Math.max(1.5, h * 0.012), fill: band, "fill-opacity": 0.85 });
  if (kind > 0.55 && w > 22) svg(g, "rect", { x: x + w * 0.24, y: y + h * 0.28, width: w * 0.52, height: h * 0.3, fill: band, "fill-opacity": 0.55 });
  return g;
}
const pick = (rand) => SPINES[Math.floor(rand() * SPINES.length)];
/** Fills a stretch of shelf with books. Returns them from left to right. */
function books(parent, x, end, base, tall, thick, rand, color) {
  const all = [];
  while (x < end - thick * 0.5) {
    const w = Math.min(end - x, thick * (0.7 + rand() * 0.6));
    all.push(spine(parent, x, base, w - 1.5, tall * (0.76 + rand() * 0.24), color ?? pick(rand), rand));
    x += w;
  }
  return all;
}
/** A plank, seen from the front, with its shadow on the wall. */
function plank(parent, y, x = 0, width = 1080, height = 44) {
  svg(parent, "rect", { x, y: y + height, width, height: height * 1.1, fill: "url(#under)" });
  svg(parent, "rect", { x, y, width, height, fill: C.oak });
  svg(parent, "rect", { x, y, width, height: Math.max(2, height * 0.14), fill: "#D7A364" });
  svg(parent, "rect", { x, y: y + height * 0.8, width, height: height * 0.2, fill: C.dark, "fill-opacity": 0.6 });
}
const shade = (parent) => { const g = svg(svg(parent, "defs"), "linearGradient", { id: "under", x2: 0, y2: 1 }); svg(g, "stop", { "stop-color": "#000", "stop-opacity": 0.45 }); svg(g, "stop", { offset: 1, "stop-color": "#000", "stop-opacity": 0 }); };
/** Settles things on the shelf one after another. */
const place = (tl, targets, at, total = 0.9, d = 0.35) => tl.fromTo(targets, { y: -46, opacity: 0 }, { y: 0, opacity: 1, duration: d, ease: "power2.in", stagger: targets.length > 1 ? total / targets.length : 0 }, at);
/** A lying book. Text goes inside it. */
function flat(parent, x, y, width, height, color) {
  const el = add(parent, "div", "flat", "", { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`, color: isPale(color) ? C.ink : C.cream, background: `linear-gradient(rgba(255,255,255,.16), transparent 16%, transparent 78%, rgba(0,0,0,.3)), linear-gradient(90deg, transparent 14px, ${C.brass}CC 14px 18px, transparent 18px calc(100% - 18px), ${C.brass}CC calc(100% - 18px) calc(100% - 14px), transparent calc(100% - 14px)), ${color}` });
  return el;
}
const drop = (tl, el, at) => tl.fromTo(el, { y: -120, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: "power2.in" }, at);

function plant(parent, x, base) {
  const g = svg(parent, "g", { transform: `translate(${x} ${base})` });
  for (let i = -3; i <= 3; i++) svg(g, "path", { d: `M0 -90Q${i * 22} -${210 - Math.abs(i) * 14} ${i * 46} -${250 - Math.abs(i) * 42}Q${i * 40 + 14} -${170 - Math.abs(i) * 14} 0 -90Z`, fill: i % 2 ? "#5E9A58" : "#3F7D4C", stroke: "#2B5B38", "stroke-width": 3 });
  svg(g, "path", { d: "M-62 -100H62L46 0H-46Z", fill: "#C96F3E" });
  svg(g, "rect", { x: -70, y: -110, width: 140, height: 28, rx: 5, fill: "#DB8450" });
}

/** The bookcase, one part for each scene. */
function bookcase(tl) {
  const world = add(document.querySelector("#sky"), "div", "", "", { position: "absolute", left: "0", top: "0" }), rand = seeded(YEAR.year);
  scenes.forEach((s, i) => {
    const part = add(world, "div", "", "", { position: "absolute", left: 0, top: `${i * DROP - 170}px`, width: "1080px", height: `${DROP}px`, background: "radial-gradient(ellipse 900px 900px at 504px 300px, #2F7257, #1D523F 45%, transparent), #143C2E" });
    const view = svg(part, "svg", { width: 1080, height: DROP, viewBox: `0 -170 1080 ${DROP}`, fill: "none" });
    shade(view);
    // Panels of the back wall.
    for (let x = 90; x < 1080; x += 150) svg(view, "rect", { x, y: -170, width: 3, height: BOARD + 170, fill: "#000", "fill-opacity": 0.14 });
    // The brass lamp above the compartment.
    svg(view, "path", { d: "M504 -170V96", stroke: "#A87F2F", "stroke-width": 12 });
    svg(view, "path", { d: "M330 160Q340 92 504 92Q668 92 678 160Z", fill: C.brass });
    svg(view, "rect", { x: 330, y: 158, width: 348, height: 12, rx: 6, fill: "#FFF3C9" });
    plank(view, BOARD);
    for (let r = 1; r < 4; r++) {
      const y = BOARD + r * 580, at = r === 1 ? [760, 250, 820, 330][i % 4] : 200 + rand() * 600;
      books(view, 50, at - 120, y, 470, 54, rand);
      books(view, at + 120, 1030, y, 470, 54, rand);
      (i + r) % 2 ? plant(view, at, y) : [0, 1, 2].forEach((n) => svg(view, "rect", { x: at - 105 + n * 8, y: y - 52 * (n + 1), width: 200 - n * 14, height: 50, rx: 5, fill: SPINES[(i + n * 3) % 8] }));
      plank(view, y);
    }
    // Everything away from the lamp is in the dark.
    svg(view, "rect", { y: BOARD + 44, width: 1080, height: DROP, fill: "#07160F", "fill-opacity": 0.34 });
    for (const x of [0, 1036]) {
      svg(view, "rect", { x, y: -170, width: 44, height: DROP + 2, fill: C.oak });
      svg(view, "rect", { x: x ? x : 36, y: -170, width: 8, height: DROP + 2, fill: C.dark });
    }
  });
  let end = 0;
  scenes.slice(0, -1).forEach((s, i) => {
    end += s.seconds;
    tl.fromTo(world, { y: -i * DROP }, { y: -(i + 1) * DROP, duration: 2 * MOVE, ease: "power2.inOut", immediateRender: false }, end - MOVE);
  });
}
/** Every scene comes up with its own part of the bookcase. */
function arrive(stage, tl, at) {
  const body = add(stage, "div", "fill");
  if (at > 0) tl.fromTo(body, { y: DROP / 2 }, { y: 0, duration: MOVE, ease: "power2.out" }, at);
  return body;
}

const THEME = {
  fonts: ["700 80px 'Garamond Local'", "600 40px 'Figtree Local'"],
  background: (tl) => bookcase(tl),
  leave: (stage, tl, end) => tl.fromTo(stage, { y: 0 }, { y: -DROP / 2, duration: MOVE, ease: "power2.in", immediateRender: false }, end - MOVE),
};
