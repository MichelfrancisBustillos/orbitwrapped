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

async function buildVideo() {
  await Promise.all(THEME.fonts.map((font) => document.fonts.load(font)));
  const tl = gsap.timeline({ paused: true });
  const rise = (target, at, { y = 34, d = 0.6, stagger = 0 } = {}) => tl.fromTo(target, { y, opacity: 0 }, { y: 0, opacity: 1, duration: d, stagger, ease: "power3.out" }, at);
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
