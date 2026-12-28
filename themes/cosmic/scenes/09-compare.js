// This year against last year, and against the goal.
scene({
  id: "compare", title: "Last year and goal", seconds: 5, show: (Y) => Y.previous || Y.goal,
  build({ stage, tl, at, rise, Y }) {
    const now = Y.booksFinished, before = Y.previous?.booksFinished, diff = now - before;
    const headline = !Y.previous ? (now >= Y.goal.target ? "Goal reached" : "Your goal") : diff === 0 ? "Right on last year's pace" : `${plural(Math.abs(diff), diff > 0 ? "more book" : "fewer book")} than ${Y.previous.year}`;
    rise(add(stage, "p", "display", headline, { position: "absolute", left: "120px", top: "296px", width: "720px", fontSize: "68px" }), at);
    const trails = canvasSvg(stage), defs = svg(trails, "defs");
    const rows = [
      Y.previous && [String(Y.previous.year), before, "bone", COLOR.bone],
      [String(Y.year), now, "sun", COLOR.sun],
      Y.goal && ["Goal", Y.goal.target, "tide", COLOR.tide],
    ].filter(Boolean);
    const max = Math.max(...rows.map((r) => r[1]), 1);
    rows.forEach(([label, value, cls, color], i) => {
      const y = 660 + i * 190, length = 40 + (580 * value) / max, t = at + 0.5 + i * 0.3;
      const gradient = svg(defs, "linearGradient", { id: `trail${i}`, gradientUnits: "userSpaceOnUse", x1: 120, x2: 120 + length, y1: 0, y2: 0 });
      svg(gradient, "stop", { offset: 0, "stop-color": color, "stop-opacity": 0 });
      svg(gradient, "stop", { offset: 1, "stop-color": color, "stop-opacity": 0.9 });
      const tail = svg(trails, "rect", { x: 120, y: y - 9, width: 0, height: 18, rx: 9, fill: `url(#trail${i})` });
      tl.fromTo(tail, { attr: { width: 0 } }, { attr: { width: length }, duration: 1.3, ease: "power3.out" }, t);
      tl.fromTo(body(stage, cls, 120, y, 30), { x: 0, opacity: 0 }, { x: length, opacity: 1, duration: 1.3, ease: "power3.out" }, t);
      const text = add(stage, "p", "lead", "", { position: "absolute", left: "120px", top: `${y - 92}px`, fontSize: "42px" });
      add(text, "span", "dim", `${label}  `, { whiteSpace: "pre" });
      add(text, "span", "", plural(value, "book"));
      rise(text, t);
    });
    if (Y.goal && Y.previous) rise(add(stage, "p", "small", now >= Y.goal.target ? "Goal reached." : `${plural(Y.goal.target - now, "book")} short of your goal.`, { position: "absolute", left: "120px", top: "1140px" }), at + 2);
  },
});
