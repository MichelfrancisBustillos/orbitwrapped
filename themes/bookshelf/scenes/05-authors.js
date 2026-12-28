// The top author's name in the lamplight, their books on the shelf.
scene({
  id: "authors", title: "Top authors", seconds: 5.5, show: (Y) => Y.topAuthors.length > 0,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), col = add(body, "div", "col"), [top, ...rest] = Y.topAuthors, parts = top.name.split(" "), last = parts.pop();
    rise(add(col, "p", "lead", authorLead(top)), at + 0.2);
    const lines = [parts.join(" "), last].filter(Boolean).map((text) => add(col, "p", "serif", text));
    fitAll(lines, 140, 768).forEach((el, i) => {
      el.style.display = "block";
      rise(el, at + 0.4 + i * 0.15);
    });
    rise(add(col, "p", "lead", authorTotal(top), { color: C.brass, marginTop: "8px" }), at + 0.8);
    rest.slice(0, 4).forEach((author, i) => {
      const line = add(col, "p", "small row", "", { marginTop: i ? 0 : "20px", lineHeight: "52px" });
      add(line, "span", "one", author.name);
      add(line, "span", "", duration(author.seconds), { flex: "none" });
      rise(line, at + 1.6 + i * 0.13, { y: 18, d: 0.35 });
    });
    const covers = top.covers.slice(0, 4), view = canvasSvg(body), left = 120 + covers.length * 176;
    covers.forEach((id, i) => drop(tl, cover(body, id, 160, { position: "absolute", left: `${120 + i * 176}px`, top: `${BOARD - 240}px` }), at + 1 + i * 0.15));
    if (left < 800) place(tl, books(view, left + 14, 900, BOARD, 236, 38, seeded(top.name.length)), at + 1.3, 0.6);
  },
});
