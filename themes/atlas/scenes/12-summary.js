// The finished chart: the year inside its own ring of days, held long enough to screenshot.
scene({
  id: "summary", title: "Summary", seconds: 6.5,
  build({ stage, tl, at, rise, Y }) {
    const map = canvasSvg(stage), read = Y.days.filter((m) => m > 0).length;
    if (read) dayRing(tl, map, { x: 504, y: 528, inner: 150, reach: 82, at: at + 0.05, seconds: 1.1, labels: false });
    const middle = add(stage, "div", "mid", "", { position: "absolute", left: "364px", top: "428px", width: "280px", height: "200px", display: "flex", alignItems: "center", justifyContent: "center" });
    fit(add(middle, "p", "title gold", Y.year), 130, 260);
    rise(middle, at + 0.1);
    const stats = [
      [num(Y.booksFinished), Y.booksFinished === 1 ? "book" : "books"],
      duration(Y.seconds).split(" "),
      Y.pages && [num(Y.pages), Y.pages === 1 ? "page" : "pages"],
      [num(read), read === 1 ? "day with a book" : "days with a book"],
    ].filter(Boolean);
    const grid = add(stage, "div", "col", "", { top: "796px", display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", columnGap: "40px", rowGap: "8px" });
    stats.forEach(([value, label], i) => {
      const cell = add(grid, "div");
      fit(add(cell, "p", "title", value), 96, 350);
      add(cell, "p", "", label, { fontSize: "36px", lineHeight: 1.05 });
      rise(cell, at + 0.6 + i * 0.12, { d: 0.4 });
    });
    ink(tl, map, through([[120, 1072], [888, 1072]]), at + 0.9, 0.7, { "stroke-width": 2 });
    const lines = add(stage, "div", "col", "", { top: "1082px" });
    [["Author", Y.topAuthors[0]?.name], ["Genre", Y.topGenres[0]?.name], ["Type", Y.personality?.name]].filter((l) => l[1]).forEach(([label, value], i) => {
      const line = add(lines, "p", "small", "", { display: "flex", gap: "20px", lineHeight: "44px" });
      add(line, "span", "gold", label, { width: "140px", flex: "none", fontWeight: 400 });
      add(line, "span", "one", value);
      rise(line, at + 1.1 + i * 0.1, { y: 16, d: 0.35 });
    });
    rise(add(stage, "p", "col gold", "OrbitWrapped", { top: "1216px", fontSize: "32px" }), at + 1.6);
  },
});
