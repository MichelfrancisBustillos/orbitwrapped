// What only Pulp scenes use: every scene is the cover of a cheap paperback, in flat inks with coarse dots and loud lettering.
const C = { ink: "#1B1420", paper: "#F6E3B4", red: "#D7301F", yellow: "#F8C21C", teal: "#1A8A86", blue: "#223E8C", orange: "#F0781E", pink: "#F27B96" };
const HUE = { sun: C.yellow, tide: "#35A9A3", ember: C.orange, bone: "#A98BD0" };

/** The painted ground of a cover, with the strip across its top that every paperback in the series has. */
function jacket(stage, ground, color = C.ink) {
  const index = scenes.findIndex((s) => stage.parentNode.id === s.id);
  Object.assign(stage.style, { background: ground, color });
  return () => {
    const strip = add(stage, "div", "decor", "", { position: "absolute", left: "0", top: "0", width: "1080px", height: "196px", background: C.paper, borderBottom: `8px solid ${C.ink}`, color: C.ink, padding: "66px 72px 0", display: "flex", justifyContent: "space-between", alignItems: "center" });
    add(strip, "p", "tall", "OrbitWrapped", { fontSize: "54px", color: C.red });
    add(strip, "p", "lead", YEAR.year);
    add(strip, "p", "tall", `No. ${index + 1}`, { fontSize: "54px" });
  };
}
/** Coarse printer's dots that fade out. */
const dots = (parent, color, style, mask) => add(parent, "div", "dots", "", { backgroundImage: `radial-gradient(circle, ${color} 36%, transparent 39%)`, maskImage: mask, ...style });
/** Rays from a point. */
function burst(parent, x, y, color, count = 18) {
  const g = svg(parent, "g", { transform: `translate(${x} ${y})` }), rays = svg(g, "g", { fill: color });
  for (let i = 0; i < count; i++) {
    const [a, b] = [i, i + 0.5].map((n) => (n / count) * 2 * Math.PI);
    svg(rays, "path", { d: `M0 0L${2300 * Math.sin(a)} ${-2300 * Math.cos(a)}L${2300 * Math.sin(b)} ${-2300 * Math.cos(b)}Z` });
  }
  return rays;
}
const spin = (tl, rays, at, seconds, turn = 10) => tl.fromTo(rays, { rotation: 0, svgOrigin: "0 0" }, { rotation: turn, duration: seconds, ease: "none" }, at);

/** A line that slams onto the cover, slanted, with a hard shadow. */
function shout(tl, parent, text, at, { cls = "tall", max, width = 740, color, shadow = C.ink, depth = 0.045, slant = -6, turn = -2.5, style = {} }) {
  const tilt = add(parent, "div", "", "", { transformOrigin: "0% 50%", marginLeft: "20px", ...style }), el = add(tilt, "p", cls, text, { color });
  fit(el, max, width);
  const drop = Math.max(3, Math.round(parseFloat(el.style.fontSize) * depth));
  el.style.textShadow = `${drop}px ${drop}px 0 ${shadow}`;
  tilt.style.transform = `rotate(${turn}deg) skewX(${slant}deg)`;
  tl.fromTo(el, { scale: 1.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.24, ease: "power3.in" }, at);
  return el;
}
/** Shouted lines of one size, close under each other. */
function shouts(tl, parent, texts, at, step, options) {
  const lines = texts.map((text, i) => shout(tl, parent, text, at + i * step, options)), size = Math.min(...lines.map((l) => parseFloat(l.style.fontSize)));
  lines.forEach((l, i) => {
    l.style.fontSize = `${size}px`;
    l.parentNode.style.marginTop = `${i ? -0.05 * size : 8}px`;
  });
}
/** A row of buildings against the sky. */
function city(parent, base, color, seed, tall, lit) {
  const rand = seeded(seed);
  for (let x = -20; x < 1080; ) {
    const w = 80 + rand() * 90, h = tall * (0.45 + rand() * 0.55);
    svg(parent, "path", { d: `M${x} ${base}V${base - h}H${x + w * 0.3}V${base - h - (rand() > 0.5 ? 34 : 0)}H${x + w * 0.7}V${base - h}H${x + w}V${base}Z`, fill: color });
    if (lit) for (let r = 0; r < h / 44 - 1; r++) for (let c = 0; c < 3; c++) if (rand() > 0.62) svg(parent, "rect", { x: x + 14 + c * (w / 3.4), y: base - h + 26 + r * 44, width: 14, height: 22, fill: lit });
    x += w + (rand() > 0.7 ? 14 : 0);
  }
}
/** A finned rocket standing on its flame, its nose at the top of the group. */
function rocket(parent, color = C.red, scale = 1) {
  const g = svg(svg(parent, "g", {}), "g"), body = svg(g, "g", { transform: `scale(${scale})`, stroke: C.ink, "stroke-width": 7, "stroke-linejoin": "round" });
  svg(body, "path", { d: "M-34 196L0 330L34 196Z", fill: C.yellow });
  svg(body, "path", { d: "M-40 130L-84 220H-30ZM40 130L84 220H30Z", fill: color });
  svg(body, "path", { d: "M0 0C62 60 58 150 36 208H-36C-58 150 -62 60 0 0Z", fill: C.paper });
  svg(body, "path", { d: "M0 0C28 27 42 58 48 90H-48C-42 58 -28 27 0 0Z", fill: color });
  svg(body, "circle", { cy: 130, r: 17, fill: C.teal });
  return g;
}

/** Years of handling: rubbed edges, a bent corner and creases, over every cover. */
function wear() {
  const view = canvasSvg(document.querySelector("#root")), rand = seeded(YEAR.year);
  view.style.zIndex = 50;
  const side = (n, at) => Array.from({ length: n + 1 }, (_, i) => at(i / n, 6 + rand() * 13)).join("L");
  svg(view, "path", { d: `M0 0H1080V1920H0ZM${side(60, (t, r) => `${16 + t * 1048} ${r}`)}L${side(100, (t, r) => `${1080 - r} ${16 + t * 1888}`)}L${side(60, (t, r) => `${1064 - t * 1048} ${1920 - r}`)}L${side(100, (t, r) => `${r} ${1904 - t * 1888}`)}Z`, fill: C.paper, "fill-rule": "evenodd" });
  for (const d of ["M44 0L38 420L46 900L36 1400L45 1920", "M820 1920L905 1830L1080 1700", "M940 0L1000 74L1080 118", "M0 1610L70 1655L128 1760L140 1920"]) svg(view, "path", { d, stroke: C.paper, "stroke-width": 4, "stroke-opacity": 0.55, "stroke-linejoin": "round" });
}

const THEME = {
  fonts: ["400 80px 'Anton Local'", "400 80px 'Bangers Local'", "800 40px 'Figtree Local'"],
  background: () => wear(),
  /** The cover is turned like a page, onto the next one's color. */
  leave(stage, tl, end, next) {
    const under = add(document.querySelector("#sky"), "div", "fill", "", { background: next.ground, visibility: "hidden" });
    tl.set(under, { visibility: "visible" }, end - 0.4).set(under, { visibility: "hidden" }, end + 0.05);
    tl.fromTo(stage, { rotationY: 0, transformOrigin: "0% 50%", transformPerspective: 2600 }, { rotationY: -92, duration: 0.4, ease: "power2.in", immediateRender: false }, end - 0.4);
  },
};
