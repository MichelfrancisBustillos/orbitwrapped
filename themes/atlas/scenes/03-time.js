// A graduated instrument ring, inked in proportion to reading and listening.
scene({
  id: "time", title: "Time spent", seconds: 5, show: (Y) => Y.seconds > 0,
  build({ stage, tl, at, rise, Y }) {
    const map = canvasSvg(stage), x = 504, y = 640, defs = svg(map, "defs");
    for (const r of [345, 262]) ink(tl, map, circle(x, y, r), at + 0.05, 0.9);
    const marks = svg(map, "g", { stroke: C.gold, "stroke-width": 2 });
    for (let i = 0; i < 120; i++) svg(marks, "path", { d: through([polar(x, y, 345, i / 120), polar(x, y, i % 5 ? 353 : 366, i / 120)]) });
    tl.fromTo(marks, { opacity: 0 }, { opacity: 1, duration: 0.5 }, at + 0.5);
    const parts = [["Reading", Y.readingSeconds, C.gold, C.gold], ["Listening", Y.listeningSeconds, C.blue, hatch(defs, "listening", C.blue, 9, 45, 4)]].filter((p) => p[1] >= 60);
    const sum = parts.reduce((n, p) => n + p[1], 0);
    let from = 0;
    // The ring is revealed by one stroke that runs round it.
    const mask = svg(defs, "mask", { id: "sweep", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: 1080, height: 1920 });
    ink(tl, mask, circle(x, y, 304), at + 0.7, 1.3, { stroke: "#fff", "stroke-width": 90 });
    const ring = svg(map, "g", { mask: "url(#sweep)" });
    parts.forEach(([, seconds, color, fill]) => {
      const to = from + seconds / sum;
      svg(ring, "path", { d: wedge(x, y, 270, 337, from, Math.min(to, from + 0.9999)), fill, stroke: color, "stroke-width": 3 });
      from = to;
    });
    const [value, unit] = duration(Y.seconds).split(" ");
    const middle = add(stage, "div", "mid", "", { position: "absolute", left: "264px", top: "400px", width: "480px", height: "480px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" });
    const number = add(middle, "p", "title", "");
    countUp(tl, number, Number(value.replace(/,/g, "")), at + 0.2, 260, 440);
    rise(number, at + 0.1);
    rise(add(middle, "p", "lead", unit), at + 0.5);
    const low = add(stage, "div", "col", "", { top: "1040px" });
    const days = Y.seconds / 86400;
    parts.forEach(([label, seconds, color, fill], i) => {
      const line = add(low, "p", "small row", "", { padding: "2px 0" });
      const name = add(line, "span", "", "", { display: "flex", alignItems: "center", gap: "18px" });
      svg(svg(name, "svg", { width: 40, height: 28, fill: "none" }), "rect", { x: 2, y: 2, width: 36, height: 24, fill, stroke: color, "stroke-width": 3 });
      add(name, "span", "", label);
      add(line, "span", "", duration(seconds));
      rise(line, at + 1.5 + i * 0.2, { y: 20, d: 0.4 });
    });
    const more = [days >= 1.5 && `That is ${num(days)} full days.`, Y.topNarrator && `Most heard voice: ${Y.topNarrator}`].filter(Boolean);
    more.forEach((text, i) => rise(add(low, "p", "small one gold", text, { marginTop: i ? "0" : "12px" }), at + 2.1 + i * 0.2, { y: 20, d: 0.4 }));
  },
});
