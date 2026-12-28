// Last year, this year and the goal as columns that shoot up.
scene({
  id: "compare", title: "Last year and goal", seconds: 5, ground: "#C5B3FF", show: (Y) => Y.previous || Y.goal,
  build({ stage, tl, at, rise, Y }) {
    paint(stage, C.lilac);
    const now = Y.booksFinished, before = Y.previous?.booksFinished, diff = now - before;
    const reached = Y.goal && now >= Y.goal.target;
    const headline = !Y.previous ? (reached ? "Goal reached" : "Your goal") : diff === 0 ? "Right on last year's pace" : `${plural(Math.abs(diff), diff > 0 ? "more book" : "fewer book")} than ${Y.previous.year}`;
    const col = add(stage, "div", "col");
    const head = add(col, "p", "head", headline, { fontSize: "84px" });
    tl.fromTo(head, { x: -950 }, { x: 0, duration: 0.6, ease: "expo.out" }, at + 0.05);
    if (Y.goal && Y.previous) rise(add(col, "p", "small", reached ? "Goal reached." : `${plural(Y.goal.target - now, "book")} short of your goal.`, { marginTop: "16px" }), at + 1.7);
    const bars = [
      Y.previous && [String(Y.previous.year), before, C.paper],
      [String(Y.year), now, C.ink],
      Y.goal && ["Goal", Y.goal.target, C.blue],
    ].filter(Boolean);
    const max = Math.max(...bars.map((b) => b[1]), 1), base = 1185, gap = 24, width = (768 - gap * (bars.length - 1)) / bars.length;
    bars.forEach(([label, value, color], i) => {
      const height = Math.max(8, (540 * value) / max), left = 120 + i * (width + gap), t = at + 0.5 + i * 0.18;
      const bar = add(stage, "div", "", "", { position: "absolute", left: `${left}px`, top: `${base - height}px`, width: `${width}px`, height: `${height}px`, background: color });
      tl.fromTo(bar, { scaleY: 0, transformOrigin: "50% 100%" }, { scaleY: 1, duration: 0.8, ease: "expo.out" }, t);
      const place = { position: "absolute", left: `${left}px`, width: `${width}px` };
      const count = add(stage, "div", "", "", { ...place, top: `${base - height - 92}px` });
      const number = fit(add(count, "p", "huge", num(value)), 96, width);
      number.style.lineHeight = "84px";
      rise(count, t + 0.25, { y: 80, d: 0.4 });
      rise(add(stage, "p", "small", label, { ...place, top: `${base + 12}px` }), t, { y: 20, d: 0.35 });
    });
  },
});
