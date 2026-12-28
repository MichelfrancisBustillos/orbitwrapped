// Last year, this year and the goal as lines that climb to their last stop.
scene({
  id: "compare", title: "Last year and goal", seconds: 5, show: (Y) => Y.previous || Y.goal,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), { head, note, bars } = comparison(Y), view = canvasSvg(body);
    sign(body, head);
    if (note) rise(add(body, "p", "col lead", note, { top: "432px" }), at + 1.5);
    const max = Math.max(...bars.map((b) => b.value), 1), width = 768 / bars.length, colors = { before: C.blue, now: C.red, goal: C.green }, base = 1150;
    bars.forEach(({ kind, label, value }, i) => {
      const x = 120 + width * (i + 0.5), y = base - 40 - (400 * value) / max, t = at + 0.4 + i * 0.2, place = { position: "absolute", left: `${x - width / 2}px`, width: `${width}px`, textAlign: "center" };
      run(tl, view, `M${x} ${base}V${y}`, colors[kind], t, 1, 60);
      pop(tl, stop(view, x, base, 20), t);
      pop(tl, stop(view, x, y, 40), t + 0.85);
      const count = add(body, "div", "", "", { ...place, top: `${y - 162}px` });
      fit(add(count, "p", "big", num(value), { lineHeight: 1 }), 100, width - 16);
      rise(count, t + 0.8, { d: 0.4 });
      rise(add(body, "p", "lead", label, { ...place, top: `${base + 40}px` }), t, { y: 20, d: 0.35 });
    });
  },
});
