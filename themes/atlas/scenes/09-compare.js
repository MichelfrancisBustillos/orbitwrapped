// Last year, this year and the goal as stars at their height above the horizon.
scene({
  id: "compare", title: "Last year and goal", seconds: 5, show: (Y) => Y.previous || Y.goal,
  build({ stage, tl, at, rise, Y }) {
    const now = Y.booksFinished, before = Y.previous?.booksFinished, diff = now - before;
    const reached = Y.goal && now >= Y.goal.target;
    const summary = !Y.previous ? (reached ? "Goal reached" : "Your goal") : diff === 0 ? "Right on last year's pace" : `${plural(Math.abs(diff), diff > 0 ? "more book" : "fewer book")} than ${Y.previous.year}`;
    const col = add(stage, "div", "col");
    rise(add(col, "p", "head", summary), at + 0.05);
    if (Y.goal && Y.previous) rise(add(col, "p", "small gold", reached ? "Goal reached." : `${plural(Y.goal.target - now, "book")} short of your goal.`, { marginTop: "16px" }), at + 1.9);
    const marks = [
      Y.previous && [String(Y.previous.year), before, C.blue, 40],
      [String(Y.year), now, C.gold, 78],
      Y.goal && ["Goal", Y.goal.target, C.red, 40],
    ].filter(Boolean);
    const map = canvasSvg(stage), base = 1130, max = Math.max(...marks.map((m) => m[1]), 1), width = 768 / marks.length;
    // The horizon, shaded like ground on an old chart.
    ink(tl, map, through([[120, base], [888, base]]), at + 0.2, 0.7, { "stroke-width": 5 });
    for (let i = 0; i < 48; i++) ink(tl, map, through([[126 + i * 16, base + 4], [114 + i * 16, base + 20]]), at + 0.3 + i * 0.012, 0.2, { "stroke-width": 2 });
    marks.forEach(([label, value, color, size], i) => {
      const x = 120 + width * (i + 0.5), y = base - 90 - (330 * value) / max, t = at + 0.6 + i * 0.25;
      const drop = svg(map, "path", { d: through([[x, base], [x, y]]), stroke: color, "stroke-width": 4, "stroke-dasharray": "4 14", "stroke-linecap": "round" });
      tl.fromTo(drop, { opacity: 0 }, { opacity: 1, duration: 0.4 }, t + 0.2);
      const mark = star(map, x, y, size, color);
      tl.fromTo(mark, { y: base - y, scale: 0.2, transformOrigin: "50% 50%" }, { y: 0, scale: 1, duration: 1, ease: "power3.out" }, t);
      const place = { position: "absolute", left: `${x - width / 2}px`, width: `${width}px`, textAlign: "center" };
      const count = add(stage, "div", "", "", { ...place, top: `${y - size - 100}px` });
      fit(add(count, "p", "title", num(value)), 100, width - 20);
      rise(count, t + 0.6, { d: 0.4 });
      rise(add(stage, "p", "lead", label, { ...place, top: `${base + 34}px` }), t, { y: 20, d: 0.35 });
    });
  },
});
