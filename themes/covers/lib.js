// What only Cover Story scenes use: every color comes from the reader's own covers, enlarged and blurred behind each scene.
const HUE = { sun: "#FFB43A", tide: "#1FB5B0", ember: "#FF5533", bone: "#8E7BFF" };
/** Every cover there is, each once. Empty for a year without any. */
const SHELF = [...new Set([...YEAR.covers, ...YEAR.topBooks.map((b) => b.cover)])].filter(Boolean);
const shelf = (i) => SHELF[i % SHELF.length] ?? null;
/** Stands in for the colors of a cover, a different pair for each scene. */
const PLAIN = [["#6A4FA0", "#25184A"], ["#1D6F78", "#0B2A3A"], ["#B0503A", "#3B1420"], ["#3F7A4C", "#10261F"]];
/** The cover behind a scene: its own, or the next one from the shelf. */
const artOf = (s) => s.art?.(YEAR) ?? shelf(scenes.indexOf(s) * 5 + 1);

const plain = (i) => `linear-gradient(160deg, ${PLAIN[i % 4].join(", ")})`;
const picture = (parent, id, cls, style = {}) => (id ? Object.assign(add(parent, "img", cls, "", style), { src: `assets/covers/${id}.jpg`, alt: "" }) : add(parent, "div", `${cls} blank`, "", style));
const SHARP = { position: "absolute", left: "-100px", top: "0", width: "1280px", height: "1920px", objectFit: "cover" };

/** Fills the scene with its cover's colors. The cover itself is sharp at first, where the last scene left off. */
function ground(stage, tl, at, id) {
  const index = scenes.findIndex((s) => stage.parentNode.id === s.id), own = id ? {} : { background: plain(index) };
  picture(stage, id, "ground", own);
  add(stage, "div", "shade");
  if (index === 0) return;
  const sharp = picture(stage, id, "", { ...SHARP, ...own });
  tl.fromTo(sharp, { opacity: 1, scale: 1 }, { opacity: 0, scale: 1.12, duration: 0.5, ease: "power2.out" }, at);
}
/** Part of a cover as the filling of a bar. */
const filled = (parent, id, style) => picture(parent, id, "", { position: "absolute", objectFit: "cover", borderRadius: "5px", boxShadow: "0 12px 30px rgba(0,0,0,.4)", ...style });

/** Covers held like a hand of cards. */
function fan(tl, parent, ids, { x, y, width, spread, at }) {
  return ids.map((id, i) => {
    const turn = (i - (ids.length - 1) / 2) * spread;
    const el = cover(parent, id, width, { position: "absolute", left: `${x - width / 2}px`, top: `${y}px`, transformOrigin: "50% 190%" });
    tl.fromTo(el, { rotation: 0, y: 1100 }, { rotation: turn, y: 0, duration: 1, ease: "power3.out" }, at + i * 0.07);
    return el;
  });
}

const THEME = {
  fonts: ["300 80px 'Figtree Local'", "500 40px 'Figtree Local'", "600 40px 'Figtree Local'"],
  background: () => {},
  /** The next scene's cover comes forward until it fills the frame. */
  leave(stage, tl, end, next) {
    const sharp = picture(stage, artOf(next), "", { ...SHARP, zIndex: 100, ...(artOf(next) ? {} : { background: plain(scenes.indexOf(next)) }) });
    tl.fromTo(sharp, { scale: 0.1, y: 1100, rotation: -14, opacity: 0 }, { opacity: 1, duration: 0.08, ease: "none" }, end - 0.42);
    tl.fromTo(sharp, { scale: 0.1, y: 1100, rotation: -14 }, { scale: 1, y: 0, rotation: 0, duration: 0.42, ease: "power3.in" }, end - 0.42);
  },
};
