// The whole year as one poster, held long enough to screenshot.
scene({
  id: "summary", title: "Summary", seconds: 6, ground: "#2B3BF0",
  build({ stage, tl, at, end, rise, Y }) {
    paint(stage, C.blue, C.paper);
    const col = add(stage, "div", "col");
    const year = slam(tl, col, Y.year, at + 0.05, { max: 370 });
    year.style.color = C.lemon;
    if (Y.covers.length) {
      strip(tl, stage, { at, seconds: end - at, top: 610, speed: -70, make: (row) => Y.covers.forEach((id) => cover(row, id, 112, { marginRight: "12px" })) });
    }
    const read = Y.days.filter((m) => m > 0).length;
    const stats = [
      [num(Y.booksFinished), Y.booksFinished === 1 ? "book" : "books"],
      duration(Y.seconds).split(" "),
      Y.pages && [num(Y.pages), Y.pages === 1 ? "page" : "pages"],
      [num(read), read === 1 ? "day with a book" : "days with a book"],
    ].filter(Boolean);
    const grid = add(stage, "div", "col", "", { top: "802px", display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", rowGap: "24px" });
    stats.forEach(([value, label], i) => {
      const cell = add(grid, "div");
      const number = fit(add(cell, "p", "huge", value), 92, 350);
      number.style.lineHeight = "78px";
      add(cell, "p", "", label, { fontSize: "32px", fontWeight: 700, lineHeight: 1.1 });
      rise(cell, at + 0.5 + i * 0.1, { d: 0.4 });
    });
    const lines = add(stage, "div", "col", "", { top: "1068px" });
    [["Author", Y.topAuthors[0]?.name], ["Genre", Y.topGenres[0]?.name], ["Type", Y.personality?.name]].filter((l) => l[1]).forEach(([label, value], i) => {
      const line = add(lines, "p", "small", "", { display: "flex", gap: "20px", lineHeight: "46px" });
      add(line, "span", "", label, { width: "130px", flex: "none" });
      add(line, "span", "one", value, { fontWeight: 900, color: C.lemon });
      rise(line, at + 1 + i * 0.1, { y: 16, d: 0.35 });
    });
    rise(add(stage, "p", "col", "OrbitWrapped", { top: "1214px", fontSize: "30px", fontWeight: 900 }), at + 1.5);
  },
});
