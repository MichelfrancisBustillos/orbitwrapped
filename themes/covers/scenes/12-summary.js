// The year as one poster under its own covers, held long enough to screenshot.
scene({
  id: "summary", title: "Summary", seconds: 6.5,
  build({ stage, tl, at, rise, Y }) {
    ground(stage, tl, at, artOf(this));
    // Without covers the year takes their place.
    const rows = Math.min(2, Math.ceil(SHELF.length / 6));
    SHELF.slice(0, 12).forEach((id, i) => {
      const img = cover(stage, id, 118, { position: "absolute", left: `${120 + (i % 6) * 130}px`, top: `${290 + Math.floor(i / 6) * 189}px`, boxShadow: "none" });
      tl.fromTo(img, { y: -700, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "power3.out" }, at + 0.15 + (11 - i) * 0.04);
    });
    const col = add(stage, "div", "col", "", { top: `${290 + rows * 189 + (rows ? 14 : 0)}px` }), head = add(col, "div", "row", "", { alignItems: "flex-end" });
    add(head, "p", "thin", Y.year, { fontSize: rows ? "124px" : "300px", marginLeft: "-6px" });
    if (rows) fit(add(add(head, "div"), "p", "lead", Y.name, { paddingBottom: "6px" }), 56, 380);
    rise(head, at + 0.4);
    const grid = add(col, "div", "", "", { marginTop: "14px", display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", columnGap: "40px", rowGap: "10px" });
    yearStats(Y).forEach(([value, label], i) => {
      const cell = add(grid, "div");
      fit(add(cell, "p", "thin", value, { lineHeight: 1 }), 78, 350);
      add(cell, "p", "", label, { fontSize: "32px", fontWeight: 500, lineHeight: 1.05 });
      rise(cell, at + 0.6 + i * 0.1, { d: 0.4 });
    });
    const lines = add(col, "div", "", "", { marginTop: "14px" });
    yearTops(Y).forEach(([label, value], i) => {
      const line = add(lines, "p", "small", "", { display: "flex", gap: "20px", lineHeight: "44px" });
      add(line, "span", "", label, { width: "130px", flex: "none", fontWeight: 400 });
      add(line, "span", "one", value);
      rise(line, at + 1.1 + i * 0.1, { y: 16, d: 0.35 });
    });
    rise(add(stage, "p", "col", "OrbitWrapped", { top: "1214px", fontSize: "30px", fontWeight: 600 }), at + 1.5);
  },
});
