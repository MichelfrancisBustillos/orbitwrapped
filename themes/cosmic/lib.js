// What only Cosmic scenes use.
const COLOR = { ink: "#071018", bone: "#F4ECDD", dim: "#A9B7BC", sun: "#FFB547", ember: "#FF6A3D", tide: "#5CC8BE" };

/** A round body centred on x, y. */
const body = (parent, cls, x, y, r) => add(parent, "div", `body ${cls}`, "", { width: `${r * 2}px`, height: `${r * 2}px`, left: `${x - r}px`, top: `${y - r}px` });

const TILT = -0.32;
function ellipse(angle, rx, ry) {
  const x = Math.cos(angle) * rx, y = Math.sin(angle) * ry;
  return { x: x * Math.cos(TILT) - y * Math.sin(TILT), y: x * Math.sin(TILT) + y * Math.cos(TILT), near: (Math.sin(angle) + 1) / 2 };
}
/** Sends covers round an ellipse, bigger when nearer. */
function orbitCovers(tl, parent, ids, { at, seconds, rx, ry, width, turn, from = 0.55, to = 1.15 }) {
  const steps = Math.ceil(seconds * 12);
  ids.forEach((id, i) => {
    const el = cover(parent, id, width, { position: "absolute", left: `${-width / 2}px`, top: `${-width * 0.75}px` });
    tl.to(el, { keyframes: Array.from({ length: steps + 1 }, (_, s) => {
      const p = ellipse((i / ids.length + (s / steps) * turn) * Math.PI * 2 + 0.4, rx, ry);
      return { x: p.x, y: p.y, scale: from + p.near * (to - from), zIndex: Math.round(p.near * 40), duration: s ? seconds / steps : 0, ease: "none" };
    }) }, at);
  });
}

function sky(tl, total) {
  const el = document.querySelector("#sky");
  const glow = (color, size, path) => {
    const g = add(el, "div", "glow", "", { left: "0", top: "0", width: `${size}px`, height: `${size}px`, background: `radial-gradient(circle, ${color} 0, transparent 67%)` });
    // Drifts slowly between points, so each scene sits in a different part of the sky.
    tl.to(g, { keyframes: path.map(([x, y], i) => ({ x, y, duration: i ? total / (path.length - 1) : 0, ease: "sine.inOut" })) }, 0);
  };
  glow("#0F4A50", 1500, [[-500, 900], [-250, -500], [400, 700], [-600, 300], [-300, 900]]);
  glow("#5A2417", 1300, [[300, -500], [500, 900], [-600, 200], [500, -300], [300, -500]]);
  let seed = YEAR.year;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const stars = (count, max) => {
    const c = add(el, "canvas", "stars");
    c.width = 1480; c.height = 2320;
    const g = c.getContext("2d");
    for (let i = 0; i < count; i++) {
      g.globalAlpha = 0.25 + rand() * 0.75;
      g.fillStyle = rand() > 0.85 ? "#FFD79A" : "#E8F1F2";
      g.beginPath();
      g.arc(rand() * c.width, rand() * c.height, 0.6 + rand() * max, 0, 7);
      g.fill();
    }
    return c;
  };
  tl.fromTo(stars(620, 1.3), { y: 60 }, { y: -60, duration: total, ease: "none" }, 0);
  tl.fromTo(stars(90, 2.8), { y: 190 }, { y: -190, duration: total, ease: "none" }, 0);
}

const THEME = {
  fonts: ["800 80px 'Unbounded Local'", "900 80px 'Unbounded Local'", "600 40px 'Figtree Local'", "700 40px 'Figtree Local'"],
  background: sky,
  leave: (stage, tl, end) => tl.to(stage, { y: -50, opacity: 0, duration: 0.3, ease: "power2.in" }, end - 0.3),
};
