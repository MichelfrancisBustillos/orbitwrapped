// The whole year in short, held long enough to screenshot.
scene({
  id: "summary", title: "Summary", seconds: 6.5,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), col = add(body, "div", "col", "", { top: "270px" });
    add(col, "p", "serif", Y.year, { fontSize: "200px", lineHeight: 1 });
    fit(add(col, "p", "head", Y.name), 80);
    rise(col, at + 0.2);
    const grid = add(body, "div", "col", "", { top: "594px", display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", columnGap: "36px", rowGap: "16px" });
    yearStats(Y).forEach(([value, label], i) => {
      const cell = add(grid, "div");
      fit(add(cell, "p", "serif", value, { color: C.brass }), 104, 360);
      add(cell, "p", "small", label, { lineHeight: 1.1 });
      rise(cell, at + 0.6 + i * 0.15);
    });
    const tops = yearTops(Y);
    tops.forEach(([label, value], i) => {
      const el = flat(body, 120 + [0, 12, -6][i], BOARD - (tops.length - i) * 90, 756, 89, SPINES[[0, 1, 5][i]]);
      add(el, "span", "small", label, { width: "118px", flex: "none" });
      add(el, "span", "serif one", value, { fontSize: "50px", lineHeight: 1.2 });
      drop(tl, el, at + 1.1 + (tops.length - i) * 0.2);
    });
  },
});
