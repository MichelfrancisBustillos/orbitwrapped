// The filled-in record of the year, held long enough to screenshot.
scene({
  id: "summary", title: "Summary", seconds: 6.5,
  build({ stage, tl, at, rise, Y }) {
    const body = card(stage, tl, at, C.buff), head = add(body, "div", "col row", "", { top: "284px", alignItems: "flex-end" });
    add(head, "p", "title red", Y.year, { fontSize: "170px", lineHeight: 0.8, paddingBottom: "8px" });
    fit(add(add(head, "div"), "p", "title", Y.name), 84, 360);
    rule(body, 428, C.red);
    rule(body, 436, C.red);
    const lines = [...yearStats(Y).map(([value, label]) => [label[0].toUpperCase() + label.slice(1), value]), ...yearTops(Y)];
    lines.forEach(([label, value], i) => {
      const top = 446 + i * 92, row = add(body, "p", "col row", "", { top: `${top}px`, lineHeight: "88px" });
      add(row, "span", "", label, { fontSize: "46px", flex: "none" });
      add(row, "span", "one typed", value, { fontSize: "56px", fontWeight: 700 });
      rule(body, top + 90);
      rise(row, at + 0.5 + i * 0.14, { y: 18, d: 0.35 });
    });
    stamp(tl, body, at + 1.8, { text: "OrbitWrapped", size: 62, width: 440, turn: -4, style: { position: "absolute", left: "420px", top: "1130px", border: "7px solid", borderRadius: "12px", padding: "14px 22px 16px" } });
  },
});
