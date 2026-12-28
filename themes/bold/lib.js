// What only Bold scenes use: flat color, heavy type, hard moves.
const C = { ink: "#14110F", paper: "#FFF6E3", blue: "#2B3BF0", lemon: "#FFD21F", tomato: "#FF5A36", pink: "#FFB0CF", forest: "#0A5140", lilac: "#C5B3FF", teal: "#3BD1B4" };
const HUE = { sun: C.lemon, tide: C.teal, ember: C.tomato, bone: C.paper };
const groundOf = (s) => (typeof s.ground === "function" ? s.ground(YEAR) : s.ground);

/** Fills the scene with its color and sets the text color. */
function paint(stage, ground, text = C.ink) {
  stage.style.background = ground;
  stage.style.color = text;
}

/** A line that slides up from behind an edge. */
function slam(tl, parent, text, at, { cls = "huge", max, width = 768, style = {} } = {}) {
  const mask = add(add(parent, "div", "", "", style), "div", "mask");
  const line = add(mask, "p", cls, text);
  if (max) {
    fit(line, max, width);
    // The mask's room is measured in the line's own size.
    mask.style.fontSize = line.style.fontSize;
  }
  tl.fromTo(line, { yPercent: 125 }, { yPercent: 0, duration: 0.5, ease: "expo.out" }, at);
  return line;
}

/** An endless row that runs off both edges. `make` fills one repeat. */
function strip(tl, parent, { at, seconds, top, speed, make }) {
  const row = add(parent, "div", "strip", "", { top: `${top}px` });
  make(row);
  const once = row.scrollWidth;
  for (let i = 1; i * once < 1080 + Math.abs(speed) * seconds + once; i++) make(row);
  const from = speed < 0 ? 0 : -speed * seconds;
  tl.fromTo(row, { x: from }, { x: from + speed * seconds, duration: seconds, ease: "none" }, at);
  return row;
}
const words = (text, size, color) => (row) => add(row, "span", "huge", text, { fontSize: `${size}px`, color, paddingRight: "0.25em", lineHeight: 1 });

/** Counts up to a number, sized for where it lands. */
function countUp(tl, el, value, at, max, d = 1.2, width = 768) {
  el.textContent = num(value);
  fit(el, max, width);
  tl.fromTo(el, { textContent: 0 }, { textContent: value, modifiers: { textContent: (n) => num(parseFloat(n)) }, duration: d, ease: "power3.out" }, at);
}

const EDGES = [{ xPercent: 100 }, { yPercent: 100 }, { xPercent: -100 }, { yPercent: -100 }];
const THEME = {
  fonts: ["700 40px 'Figtree Local'", "800 40px 'Figtree Local'", "900 80px 'Figtree Local'"],
  background: () => {},
  /** The next scene's color sweeps in from a different edge each time. */
  leave(stage, tl, end, next) {
    const sweep = add(stage, "div", "fill", "", { background: groundOf(next), zIndex: 100 });
    tl.fromTo(sweep, EDGES[scenes.indexOf(next) % 4], { xPercent: 0, yPercent: 0, duration: 0.32, ease: "power4.in" }, end - 0.32);
  },
};
