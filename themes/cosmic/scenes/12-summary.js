// The whole year on one card, held long enough to screenshot.
scene({
  id: "summary", title: "Summary", seconds: 6,
  build({ stage, tl, at, end, rise, Y }) {
    const system = add(stage, "div", "centre", "", { top: "490px" });
    const sun = body(system, "sun", 0, 0, 135);
    sun.style.zIndex = 20;
    rise(add(system, "p", "display mid", Y.year, { position: "absolute", left: "-150px", top: "-36px", width: "300px", fontSize: "66px", color: COLOR.ink, zIndex: 21 }), at + 0.2);
    orbitCovers(tl, system, Y.covers.slice(0, 10), { at, seconds: end - at, rx: 350, ry: 165, width: 96, turn: 0.4, from: 0.6, to: 1.1 });
    tl.fromTo(system, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.1, ease: "power3.out" }, at);
    const read = Y.days.filter((m) => m > 0).length;
    const stats = [
      [num(Y.booksFinished), Y.booksFinished === 1 ? "book" : "books"],
      duration(Y.seconds).split(" "),
      Y.pages && [num(Y.pages), Y.pages === 1 ? "page" : "pages"],
      [num(read), read === 1 ? "day with a book" : "days with a book"],
    ].filter(Boolean);
    const grid = add(stage, "div", "", "", { position: "absolute", left: "120px", top: "805px", width: "740px", display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", rowGap: "20px" });
    stats.forEach(([value, label], i) => {
      const cell = add(grid, "div");
      fit(add(cell, "p", "display", value), 58, 340);
      add(cell, "p", "dim", label, { fontSize: "32px", fontWeight: 600 });
      rise(cell, at + 0.6 + i * 0.12);
    });
    const lines = add(stage, "div", "", "", { position: "absolute", left: "120px", top: "1060px", width: "740px" });
    [["Author", Y.topAuthors[0]?.name], ["Genre", Y.topGenres[0]?.name], ["Type", Y.personality?.name]].filter((l) => l[1]).forEach(([label, value], i) => {
      const line = add(lines, "p", "small", "", { display: "flex", gap: "20px", padding: "3px 0" });
      add(line, "span", "dim", label, { width: "130px", flex: "none" });
      add(line, "span", "one", value);
      rise(line, at + 1.2 + i * 0.12, { y: 16, d: 0.4 });
    });
    rise(add(stage, "p", "line display gold", "OrbitWrapped", { top: "1225px", fontSize: "26px", letterSpacing: "0", textAlign: "left" }), at + 1.8);
  },
});
