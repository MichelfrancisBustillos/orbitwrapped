// What only Arcade scenes use: every scene is a screen of one game, above a hero who walks through the whole year with a book.
const C = { black: "#07070F", white: "#F4F4FF", pink: "#FF2E88", cyan: "#2DE2E6", yellow: "#FFD319", green: "#3DF56B", orange: "#FF7A1A", purple: "#A46BFF", dim: "#2A2A48" };
const NEON = [C.pink, C.yellow, C.cyan, C.green, C.orange, C.purple];
const HUE = { sun: C.yellow, tide: C.cyan, ember: C.orange, bone: C.purple };
const GROUND = 1700;

const INVADERS = [
  ["..#.....#..", "...#...#...", "..#######..", ".##.###.##.", "###########", "#.#######.#", "#.#.....#.#", "...##.##..."],
  ["....###....", "..#######..", ".#########.", ".##..#..##.", ".#########.", "...#...#...", "..#.###.#..", ".#.#...#.#."],
  ["...#####...", ".#########.", "###########", "###..#..###", "###########", "..###.###..", ".##..#..##.", "..##...##.."],
];
const STAR = [".....#.....", ".....#.....", "....###....", "....###....", "###########", ".#########.", "..#######..", "..#######..", ".####.####.", ".###...###.", ".#.......#."];
const COIN = ["..####..", ".######.", "###oo###", "###oo###", "###oo###", "###oo###", ".######.", "..####.."];
const HERO = ["...hhhhh....", "..hhhhhhh...", "..hhsssss...", "..hskssk....", "..ssssss....", "...ssss.....", "..bbbbb.ww..", ".bbbbbbbwww.", ".bsbbbssrww.", "..bbbbb.rww.", "..bbbbb....."];
const LEGS = [["..ll.lll....", ".ll....ll...", ".oo....oo..."], ["...lll......", "...lll......", "...ooo......"]];

/** Draws rows of letters as pixels. `colors` is one color or a color for each letter. */
function sprite(parent, rows, size, colors, x = 0, y = 0) {
  const g = svg(parent, "g", { transform: `translate(${x} ${y})`, "shape-rendering": "crispEdges" }), paths = {};
  rows.forEach((row, r) => [...row].forEach((k, c) => k !== "." && (paths[k] = (paths[k] ?? "") + `M${c * size} ${r * size}h${size}v${size}h${-size}z`)));
  for (const k in paths) svg(g, "path", { d: paths[k], fill: typeof colors === "string" ? colors : colors[k] });
  return g;
}
const heroColors = (shirt) => ({ h: "#7A4A22", s: "#FFC79A", k: C.black, b: shirt, w: C.white, r: C.pink, l: "#3D5BFF", o: C.orange });

// Everything moves in jumps, as on an old machine.
const jump = (n) => `steps(${n})`;
const show = (tl, target, at) => tl.fromTo(target, { opacity: 0 }, { opacity: 1, duration: 0.01 }, at);
const slide = (tl, target, at, from = -1000) => tl.fromTo(target, { x: from }, { x: 0, duration: 0.4, ease: jump(8) }, at);
/** Turns a thing off and on again until the end. */
const blink = (tl, target, at, end, period = 0.9) => tl.fromTo(target, { opacity: 1 }, { opacity: 0, duration: period, repeat: Math.max(0, Math.ceil((end - at) / period) - 1), ease: (t) => (t < 0.6 ? 0 : 1), immediateRender: false }, at);
/** Letters that appear one by one, a word never split over two lines. */
function type(tl, parent, text, at, seconds) {
  const letters = text.split(/\s+/).flatMap((word, i) => {
    if (i) parent.append(" ");
    const box = add(parent, "span", "", "", { display: "inline-block", maxWidth: "100%", overflowWrap: "anywhere" });
    return [...word].map((letter) => add(box, "span", "", letter));
  });
  tl.fromTo(letters, { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: seconds / letters.length }, at);
}
/** A line of large letters with a hard drop of another color. A long one gets two lines instead of tiny letters. */
function title(parent, text, max, color, drop, width = 760) {
  const el = fit(add(parent, "p", "", text, { color, lineHeight: 1.2 }), max, width);
  if (parseFloat(el.style.fontSize) < 32) Object.assign(el.style, { fontSize: "38px", whiteSpace: "normal", textWrap: "balance" });
  const d = Math.max(3, Math.round(parseFloat(el.style.fontSize) / 14));
  el.style.textShadow = `${d}px ${d}px 0 ${drop}`;
  return el;
}
/** A meter of blocks that fills up. */
function meter(tl, parent, y, share, color, at, height = 44) {
  const view = svg(parent, "svg", { width: 768, height, viewBox: `0 0 768 ${height}`, style: `position:absolute;left:120px;top:${y}px`, "shape-rendering": "crispEdges" }), full = Math.max(1, Math.round(32 * share));
  const blocks = Array.from({ length: 32 }, (_, i) => {
    svg(view, "rect", { x: i * 24, width: 20, height, fill: C.dim });
    return i < full ? svg(view, "rect", { x: i * 24, width: 20, height, fill: color }) : null;
  }).filter(Boolean);
  tl.fromTo(blocks, { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: 0.7 / 32 }, at);
}

/** The land the hero walks through, in two copies that loop. */
function land(tl, total) {
  const sky = document.querySelector("#sky"), rand = seeded(YEAR.year), view = canvasSvg(sky);
  for (let i = 0; i < 90; i++) svg(view, "rect", { x: Math.floor(rand() * 135) * 8, y: Math.floor(rand() * 200) * 8, width: 5, height: 5, fill: [C.white, C.cyan, C.purple][i % 3], "fill-opacity": 0.25 + rand() * 0.35 });
  const loop = (target, width, speed) => tl.fromTo(target, { x: 0 }, { x: -width, duration: width / speed, repeat: Math.ceil((total * speed) / width), ease: jump(Math.round(width / 8)) }, 0);
  const hills = svg(view, "g"), coins = svg(view, "g"), ground = svg(view, "g", { "shape-rendering": "crispEdges" });
  const heights = Array.from({ length: 27 }, (_, i) => Math.round(5 + 3 * Math.sin((i / 27) * 4 * Math.PI) + 2 * Math.sin((i / 27) * 10 * Math.PI)));
  for (const copy of [0, 1080]) {
    heights.forEach((h, i) => svg(hills, "rect", { x: copy + i * 40, y: GROUND - h * 24, width: 40, height: h * 24, fill: "#1B1440" }));
    for (const x of [150, 220, 290, 830, 900]) sprite(coins, COIN, 6, { "#": C.yellow, o: C.orange }, copy + x, GROUND - 330);
  }
  for (let x = 0; x < 1200; x += 80) {
    svg(ground, "rect", { x, y: GROUND, width: 80, height: 14, fill: C.green });
    svg(ground, "rect", { x, y: GROUND + 14, width: 80, height: 10, fill: "#1C8A45" });
    for (let r = 0; r < 5; r++) for (const c of [0, 40]) svg(ground, "rect", { x: x + c + (r % 2) * 20, y: GROUND + 30 + r * 40, width: 34, height: 34, fill: r % 2 ? "#5A2A1C" : "#6E3522" });
  }
  loop(hills, 1080, 40);
  loop(coins, 1080, 160);
  loop(ground, 80, 160);
  const hero = svg(view, "g", { transform: `translate(420 ${GROUND - 196})` });
  sprite(hero, HERO, 14, heroColors(C.cyan));
  LEGS.forEach((rows, i) => {
    const legs = svg(hero, "g");
    sprite(legs, rows, 14, heroColors(C.cyan), 0, 154);
    tl.fromTo(legs, { opacity: 1 - i }, { opacity: i, duration: 0.4, repeat: Math.ceil(total / 0.4), ease: (t) => (t < 0.5 ? 0 : 1) }, 0);
  });
}
/** What lies over the game: the line that is always on top, the lines of the tube, and the blocks that hide a change of screen but leave the hero walking. */
function screen(tl) {
  const root = document.querySelector("#root"), over = canvasSvg(root), curtain = svg(over, "g", { "shape-rendering": "crispEdges" }), blocks = [];
  over.style.zIndex = 40;
  for (let r = 0; r < 11; r++) for (let c = 0; c < 9; c++) blocks.push(svg(curtain, "rect", { x: c * 120, y: r * 120, width: 121, height: 121, fill: C.black, opacity: 0 }));
  const top = add(root, "div", "decor", "", { position: "absolute", zIndex: 41, left: "72px", top: "110px", width: "936px", display: "flex", justifyContent: "space-between", fontSize: "30px", lineHeight: 1.5 });
  add(top, "p", "", "ORBITWRAPPED", { color: C.pink });
  const level = add(top, "div", "", "", { position: "relative", width: "300px", height: "45px", color: C.cyan });
  let end = 0;
  scenes.forEach((s, i) => {
    const text = add(level, "p", "", `STAGE ${String(i + 1).padStart(2, "0")}`, { position: "absolute", right: 0 });
    tl.fromTo(text, { opacity: 0 }, { opacity: 1, duration: 0.01 }, end);
    end += s.seconds;
    if (i === scenes.length - 1) return;
    tl.to(text, { opacity: 0, duration: 0.01 }, end - 0.01);
    const order = (n) => (((n % 9) + Math.floor(n / 9)) / 18) * 0.28;
    tl.fromTo(blocks, { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: order, immediateRender: false }, end - 0.3);
    tl.fromTo(blocks, { opacity: 1 }, { opacity: 0, duration: 0.01, stagger: order, immediateRender: false }, end + 0.02);
  });
  add(root, "div", "fill", "", { zIndex: 42, background: "repeating-linear-gradient(transparent 0 4px, rgba(0,0,0,.26) 4px 7px), radial-gradient(ellipse 80% 72% at 50% 50%, transparent 62%, rgba(0,0,0,.5))" });
}

const THEME = {
  fonts: ["400 40px 'Pixel Local'", "400 40px 'Figtree Local'"],
  background(tl, total) {
    land(tl, total);
    screen(tl);
  },
  // The curtain of blocks hides the change.
  leave: () => {},
};
