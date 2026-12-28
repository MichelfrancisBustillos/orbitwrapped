// What only Library Card scenes use: catalog cards that rise from an open drawer, ruled in red and blue and stamped with ink.
const C = { ink: "#26304F", red: "#B02E26", rule: "#7D9CC0", buff: "#F3E3BC", blue: "#CFE0E8", salmon: "#F4C6AC", green: "#CBDDBB" };
const HUE = { sun: "#A9690F", tide: "#1C6478", ember: "#B02E26", bone: "#26304F" };
const RIM = 1400;

/** The scene's card, rising out of the drawer. Everything on it moves with it. */
function card(stage, tl, at, paper, tab) {
  const body = add(stage, "div", "fill");
  if (tab) add(body, "div", "", "", { position: "absolute", left: "96px", top: "136px", width: "260px", height: "90px", background: paper, borderRadius: "16px 16px 0 0" });
  add(body, "div", "", "", { position: "absolute", left: "48px", top: "212px", width: "984px", height: "1240px", background: paper, borderRadius: "10px", boxShadow: "0 -6px 30px rgba(20,8,2,.45)" });
  tl.fromTo(body, { y: 1290 }, { y: 0, duration: 0.6, ease: "back.out(0.8)" }, at);
  return body;
}
/** A printed line. Red ones come in pairs, as on real catalog cards. */
function rule(parent, top, color = C.rule, left = 48, width = 984) {
  add(parent, "div", "", "", { position: "absolute", left: `${left}px`, top: `${top}px`, width: `${width}px`, height: "3px", background: color });
}
/** Hits the card with ink. */
function stamp(tl, parent, at, { text, color = C.red, turn = -5, size, width = 768, style = {} }) {
  const el = add(parent, "div", "stamp", "", { color, ...style });
  const lines = [].concat(text).map((line) => add(add(el, "div"), "span", "", line));
  fitAll(lines, size, width);
  tl.fromTo(el, { scale: 1.7, rotation: turn - 6, opacity: 0 }, { scale: 1, rotation: turn, opacity: 1, duration: 0.2, ease: "power3.in" }, at);
  return el;
}
/** Cards seen from above: one thin edge after another. */
const edges = (color, angle) => `repeating-linear-gradient(${angle}deg, ${color} 0 7px, rgba(38,20,10,.35) 7px 9px)`;

const wood = (light, dark) => `repeating-linear-gradient(91deg, rgba(0,0,0,.05) 0 3px, transparent 3px 11px, rgba(255,255,255,.03) 11px 14px, transparent 14px 29px), linear-gradient(${light}, ${dark})`;
function pull(parent, x, y, scale) {
  const box = add(parent, "div", "", "", { position: "absolute", left: `${x - 150}px`, top: `${y}px`, width: "300px", height: "150px", transform: `scale(${scale})` });
  add(box, "div", "", "", { position: "absolute", left: "0", top: "0", width: "300px", height: "96px", background: "#F3E3BC", border: "12px solid #B88A3C", borderRadius: "6px" });
  add(box, "div", "", "", { position: "absolute", left: "100px", top: "104px", width: "100px", height: "46px", background: "#B88A3C", borderRadius: "0 0 50px 50px" });
  return box;
}
/** The cabinet behind, and the open drawer's front, which hides the foot of every card. */
function cabinet() {
  const sky = document.querySelector("#sky");
  const defs = canvasSvg(sky);
  const rough = svg(defs, "filter", { id: "rough", x: "-5%", y: "-5%", width: "110%", height: "110%" });
  svg(rough, "feTurbulence", { type: "fractalNoise", baseFrequency: 0.055, numOctaves: 3, seed: 4, result: "n" });
  svg(rough, "feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: 7 });
  for (let row = 0; row < 5; row++) for (let i = 0; i < 2; i++) {
    const front = add(sky, "div", "", "", { position: "absolute", left: `${i * 540 + 8}px`, top: `${row * 300 - 84}px`, width: "524px", height: "284px", background: wood("#6E4325", "#5A351D"), borderRadius: "6px", boxShadow: "inset 0 3px 0 rgba(255,220,170,.18), inset 0 -5px 0 rgba(0,0,0,.3)" });
    pull(front, 262, 80, 0.7);
  }
  const front = add(document.querySelector("#root"), "div", "", "", { position: "absolute", left: "0", top: `${RIM - 26}px`, width: "1080px", height: "560px", zIndex: 50 });
  // The cards waiting in the drawer.
  [C.salmon, C.buff, C.blue, C.green, C.buff].forEach((paper, i) => add(front, "div", "", "", { position: "absolute", left: `${48 + (i % 3) * 4}px`, top: `${i * 6}px`, width: "980px", height: "60px", background: paper, borderTop: "2px solid rgba(38,20,10,.45)", borderRadius: "8px 8px 0 0" }));
  add(front, "div", "", "", { position: "absolute", left: "0", top: "32px", width: "1080px", height: "530px", background: wood("#9A6234", "#7A4A26"), boxShadow: "inset 0 6px 0 rgba(255,225,180,.35), 0 -10px 24px rgba(20,8,2,.4)" });
  const label = pull(front, 504, 170, 1.7);
  add(label, "p", "one", YEAR.year, { position: "absolute", left: "12px", top: "18px", width: "276px", textAlign: "center", fontSize: "52px", lineHeight: 1.1, color: C.ink });
}

const THEME = {
  fonts: ["400 40px 'Courier Prime Local'", "700 40px 'Courier Prime Local'", "400 80px 'EB Garamond Local'", "700 40px 'EB Garamond Local'", "900 80px 'Figtree Local'"],
  background: () => cabinet(),
  /** The card is put back in the drawer. */
  leave: (stage, tl, end) => tl.fromTo(stage.firstElementChild, { y: 0 }, { y: 1290, duration: 0.35, ease: "power2.in", immediateRender: false }, end - 0.35),
};
