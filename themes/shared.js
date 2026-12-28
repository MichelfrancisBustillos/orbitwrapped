// Shared by every theme. Motion must be a pure function of timeline time, so any frame can be rendered alone.
// Each theme's lib.js defines THEME: fonts to load, background(tl, total), and leave(stage, tl, end, next) for the change of scene.
const scenes = [];
const scene = (s) => scenes.push(s);
const SVG = "http://www.w3.org/2000/svg";

function add(parent, tag, cls = "", text = "", style = {}) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text !== "") el.textContent = text;
  Object.assign(el.style, style);
  return parent.appendChild(el);
}
function svg(parent, tag, attrs = {}) {
  const el = document.createElementNS(SVG, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return parent.appendChild(el);
}
const canvasSvg = (parent) => svg(parent, "svg", { width: 1080, height: 1920, viewBox: "0 0 1080 1920", fill: "none", style: "position:absolute;left:0;top:0" });

function cover(parent, id, width, style = {}) {
  const el = add(parent, id ? "img" : "div", id ? "cover" : "cover blank", "", { width: `${width}px`, height: `${width * 1.5}px`, ...style });
  if (id) Object.assign(el, { src: `assets/covers/${id}.jpg`, alt: "" });
  return el;
}
/** Shrinks one line of text until it fits. */
function fit(el, max, width = 768) {
  el.style.whiteSpace = "nowrap";
  el.style.display = "inline-block";
  el.style.fontSize = `${max}px`;
  const natural = el.getBoundingClientRect().width;
  if (natural > width) el.style.fontSize = `${Math.floor((max * width) / natural)}px`;
  return el;
}

/** Shrinks several lines together, so they stay the same size. */
function fitAll(els, max, width) {
  els.forEach((el) => fit(el, max, width));
  const size = Math.min(...els.map((el) => parseFloat(el.style.fontSize)));
  els.forEach((el) => (el.style.fontSize = `${size}px`));
  return els;
}

const num = (n) => Math.round(n).toLocaleString("en-US");
const plural = (n, unit) => `${num(n)} ${unit}${Math.round(n) === 1 ? "" : "s"}`;
const duration = (s) => (s >= 3570 ? plural(s / 3600, "hour") : plural(Math.max(1, s / 60), "minute"));

/** The same numbers every time for the same seed, so every frame agrees. */
function seeded(seed) {
  let s = (seed % 2147483646) + 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
/** Counts up to a number, sized for where it lands. */
function counter(tl, el, value, at, max, width = 768, d = 1.2) {
  el.textContent = num(value);
  fit(el, max, width);
  tl.fromTo(el, { textContent: 0 }, { textContent: value, modifiers: { textContent: (n) => num(parseFloat(n)) }, duration: d, ease: "power2.out" }, at);
}

// What the year says, for themes that only differ in how they draw it.
const readDays = (Y) => Y.days.filter((m) => m > 0).length;
const timeParts = (Y) => [["Reading", Y.readingSeconds], ["Listening", Y.listeningSeconds]].filter((p) => p[1] >= 60);
const timeNotes = (Y) => [Y.seconds / 86400 >= 1.5 && `That is ${num(Y.seconds / 86400)} full days.`, Y.topNarrator && `Most heard voice: ${Y.topNarrator}`].filter(Boolean);
const authorLead = (top) => (top.books > 1 ? "You kept coming back to" : "You spent the most time with");
const authorTotal = (top) => (top.books ? `${duration(top.seconds)}, ${plural(top.books, "book")}` : duration(top.seconds));
const genreShare = (Y) => `${Math.round((100 * Y.topGenres[0].seconds) / Y.seconds)}% ${Y.topGenres[0].name}`;
function habitFacts(Y) {
  // A handful of days is too few to call anything a favorite.
  if (readDays(Y) < 7) return [];
  return [
    Y.longestStreak > 1 && [plural(Y.longestStreak, "day"), "longest streak"],
    Y.busiestWeekday !== null && [["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][Y.busiestWeekday], "favorite day"],
    Y.busiestHour !== null && [`${Y.busiestHour % 12 || 12} ${Y.busiestHour < 12 ? "am" : "pm"}`, "favorite hour"],
  ].filter(Boolean);
}
function comparison(Y) {
  const now = Y.booksFinished, diff = now - Y.previous?.booksFinished, reached = Y.goal && now >= Y.goal.target;
  return {
    head: !Y.previous ? (reached ? "Goal reached" : "Your goal") : diff === 0 ? "Right on last year's pace" : `${plural(Math.abs(diff), diff > 0 ? "more book" : "fewer book")} than ${Y.previous.year}`,
    note: Y.goal && Y.previous ? (reached ? "Goal reached." : `${plural(Y.goal.target - now, "book")} short of your goal.`) : "",
    bars: [Y.previous && ["before", String(Y.previous.year), Y.previous.booksFinished], ["now", String(Y.year), now], Y.goal && ["goal", "Goal", Y.goal.target]].filter(Boolean).map(([kind, label, value]) => ({ kind, label, value })),
  };
}
const yearStats = (Y) => [
  [num(Y.booksFinished), Y.booksFinished === 1 ? "book" : "books"],
  duration(Y.seconds).split(" "),
  Y.pages && [num(Y.pages), Y.pages === 1 ? "page" : "pages"],
  [num(readDays(Y)), readDays(Y) === 1 ? "day with a book" : "days with a book"],
].filter(Boolean);
const yearTops = (Y) => [["Author", Y.topAuthors[0]?.name], ["Genre", Y.topGenres[0]?.name], ["Type", Y.personality?.name]].filter((l) => l[1]);
/** Calls back for every day with its month, date and minutes. */
function eachDay(Y, use) {
  for (let m = 0, day = 0; m < 12; m++) {
    const length = new Date(Date.UTC(Y.year, m + 1, 0)).getUTCDate();
    for (let d = 0; d < length; d++, day++) use(m, d, Y.days[day] ?? 0);
  }
}
/** Five shapes in a row, filled up to the rating. `draw` adds one shape to a group and returns nothing. */
function ratingRow(parent, rating, x, y, gap, size, draw) {
  return Array.from({ length: 5 }, (_, i) => {
    const place = svg(svg(parent, "g", { transform: `translate(${x + i * gap} ${y})` }), "g");
    draw(place, false);
    const clip = svg(place, "clipPath", { id: `rated${i}` });
    svg(clip, "rect", { x: -size, y: -size, width: 2 * size * Math.max(0, Math.min(1, rating - i)), height: 2 * size });
    draw(svg(place, "g", { "clip-path": `url(#rated${i})` }), true);
    return place;
  });
}
const fiveStar = (r) => `M${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, q = i % 2 ? r * 0.42 : r; return `${(q * Math.sin(a)).toFixed(1)} ${(-q * Math.cos(a)).toFixed(1)}`; }).join("L")}Z`;

async function buildVideo() {
  await Promise.all(THEME.fonts.map((font) => document.fonts.load(font)));
  const tl = gsap.timeline({ paused: true });
  const rise = (target, at, { y = 34, d = 0.6, stagger = 0 } = {}) => tl.fromTo(target, { y, opacity: 0 }, { y: 0, opacity: 1, duration: d, stagger, ease: "power3.out" }, at);
  // A scene can last longer than its file says, so that the next one starts on a beat.
  for (const s of scenes) s.seconds = Number(document.getElementById(s.id).dataset.duration);
  THEME.background(tl, Number(document.querySelector("#root").dataset.duration));
  scenes.forEach((s, i) => {
    const clip = document.getElementById(s.id), stage = clip.firstElementChild;
    const at = Number(clip.dataset.start), end = at + s.seconds;
    s.build({ stage, tl, at, end, rise, Y: YEAR, previous: scenes[i - 1]?.id });
    if (!s.ownExit && i < scenes.length - 1) THEME.leave(stage, tl, end, scenes[i + 1]);
  });
  window.__timelines = window.__timelines || {};
  window.__timelines.orbitwrapped = tl;
}
