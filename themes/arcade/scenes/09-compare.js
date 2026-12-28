// Last year, this year and the goal as towers of blocks.
scene({
  id: "compare", title: "Last year and goal", seconds: 5, show: (Y) => Y.previous || Y.goal,
  build({ stage, tl, at, Y }) {
    const { head, note, bars } = comparison(Y), col = add(stage, "div", "col"), view = canvasSvg(stage), max = Math.max(...bars.map((b) => b.value), 1), width = 768 / bars.length, base = 1190, size = 30;
    add(col, "p", "head", head, { color: C.yellow, textWrap: "balance" });
    if (note) add(col, "p", "small", note, { marginTop: "14px" });
    show(tl, col, at + 0.2);
    view.setAttribute("shape-rendering", "crispEdges");
    bars.forEach(({ kind, label, value }, i) => {
      const x = 120 + width * (i + 0.5), rows = value ? Math.max(1, Math.round((15 * value) / max)) : 0, t = at + 0.5 + i * 0.3, color = { before: C.cyan, now: C.pink, goal: C.green }[kind];
      const tower = Array.from({ length: rows }, (_, r) => {
        const g = svg(view, "g");
        for (let c = 0; c < 5; c++) svg(g, "rect", { x: x - 75 + c * size + 2, y: base - (r + 1) * size + 2, width: size - 5, height: size - 5, fill: kind === "goal" ? "none" : color, stroke: color, "stroke-width": 4 });
        return g;
      });
      if (rows) tl.fromTo(tower, { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: 0.9 / rows }, t);
      const place = { position: "absolute", left: `${x - width / 2}px`, width: `${width}px`, textAlign: "center" }, count = add(stage, "div", "", "", { ...place, top: `${base - rows * size - 84}px` });
      fit(add(count, "p", "", num(value), { lineHeight: 1.3, color: kind === "now" ? C.yellow : C.white }), 56, width - 24);
      show(tl, count, t + 0.95);
      show(tl, add(stage, "p", "lead", label, { ...place, top: `${base + 8}px` }), t);
    });
  },
});
