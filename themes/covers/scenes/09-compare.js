// Last year, this year and the goal as columns cut from covers.
scene({
  id: "compare", title: "Last year and goal", seconds: 5, show: (Y) => Y.previous || Y.goal,
  build({ stage, tl, at, rise, Y }) {
    ground(stage, tl, at, artOf(this));
    const { head, note, bars } = comparison(Y), col = add(stage, "div", "col");
    rise(add(col, "p", "head", head), at + 0.2);
    if (note) rise(add(col, "p", "small", note, { marginTop: "16px" }), at + 1.6);
    const base = 1180, max = Math.max(...bars.map((b) => b.value), 1), gap = 24, width = (768 - gap * (bars.length - 1)) / bars.length;
    bars.forEach(({ kind, label, value }, i) => {
      const height = Math.max(10, (500 * value) / max), left = 120 + i * (width + gap), t = at + 0.5 + i * 0.18, place = { position: "absolute", left: `${left}px`, width: `${width}px` };
      const column = filled(stage, shelf(i * 4 + 2), { ...place, top: `${base - height}px`, height: `${height}px`, filter: kind === "now" ? "" : "saturate(.35) brightness(.75)" });
      tl.fromTo(column, { clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0% 0 0 0)", duration: 0.9, ease: "power3.out" }, t);
      const count = add(stage, "div", "", "", { ...place, top: `${base - height - 100}px` });
      fit(add(count, "p", "thin", num(value)), 100, width);
      rise(count, t + 0.3, { y: 60, d: 0.5 });
      rise(add(stage, "p", "small", label, { ...place, top: `${base + 14}px` }), t, { y: 20, d: 0.35 });
    });
  },
});
