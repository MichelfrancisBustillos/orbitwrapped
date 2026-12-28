// The back cover: the whole year in short, held long enough to screenshot.
scene({
  id: "summary", title: "Summary", seconds: 6.5, ground: "#F8C21C",
  build({ stage, tl, at, end, rise, Y }) {
    const strip = jacket(stage, this.ground);
    spin(tl, burst(canvasSvg(stage), 504, 520, "#F5AE10", 20), at, end - at, 7);
    const town = canvasSvg(stage);
    city(town, 1930, C.red, 21, 520);
    city(town, 1930, C.ink, 8, 330, C.yellow);
    strip();
    const col = add(stage, "div", "col", "", { top: "254px" });
    shout(tl, col, String(Y.year), at + 0.1, { max: 280, color: C.red });
    rise(add(col, "p", "loud one", Y.name, { fontSize: "74px", marginTop: "-8px" }), at + 0.4);
    const grid = add(stage, "div", "col", "", { top: "668px", display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", columnGap: "36px", rowGap: "10px" });
    yearStats(Y).forEach(([value, label], i) => {
      const cell = add(grid, "div");
      fit(add(cell, "p", "tall", value), 92, 350);
      add(cell, "p", "small", label, { lineHeight: 1 });
      tl.fromTo(cell, { scale: 1.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.2, ease: "power3.in" }, at + 0.7 + i * 0.16);
    });
    const block = add(stage, "div", "", "", { position: "absolute", left: "0", top: "1000px", width: "944px", padding: "14px 56px 16px 120px", background: C.ink, color: C.paper });
    yearTops(Y).forEach(([label, value]) => {
      const line = add(block, "p", "", "", { display: "flex", gap: "20px", alignItems: "baseline" });
      add(line, "span", "small", label, { width: "140px", flex: "none" });
      add(line, "span", "tall one", value, { fontSize: "46px", lineHeight: "66px", color: C.yellow });
    });
    tl.fromTo(block, { x: -1000 }, { x: 0, duration: 0.4, ease: "power4.out" }, at + 1.4);
  },
});
