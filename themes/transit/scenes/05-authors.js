// The top author with their books as stops, and a line each for the others.
scene({
  id: "authors", title: "Top authors", seconds: 5.5, show: (Y) => Y.topAuthors.length > 0,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), [top, ...rest] = Y.topAuthors, col = add(body, "div", "col"), view = canvasSvg(body);
    rise(add(col, "p", "lead", authorLead(top)), at + 0.2);
    const parts = top.name.split(" "), last = parts.pop();
    const lines = [parts.join(" "), last].filter(Boolean).map((text) => add(add(col, "div", "", "", { marginTop: "8px" }), "p", "big", text, { lineHeight: 1 }));
    fitAll(lines, 150, 768);
    rise(lines.map((l) => l.parentNode), at + 0.3, { stagger: 0.12 });
    rise(add(col, "p", "lead", authorTotal(top), { marginTop: "14px" }), at + 0.6);
    const books = top.covers.slice(0, 4);
    if (books.length) {
      run(tl, view, `M-40 860H${190 + (books.length - 1) * 180}`, C.red, at + 0.7, 0.9, 34);
      books.forEach((id, i) => pop(tl, cover(body, id, 128, { position: "absolute", left: `${126 + i * 180}px`, top: "764px" }), at + 0.9 + i * 0.16, 0.4));
    }
    rest.slice(0, 4).forEach((author, i) => {
      const y = 1034 + i * 58, t = at + 1.5 + i * 0.15;
      run(tl, view, `M-40 ${y}H138`, LINES[i + 1], t, 0.4, 24);
      pop(tl, stop(view, 138, y, 15), t + 0.3);
      const row = add(body, "p", "row", "", { position: "absolute", left: "182px", top: `${y - 24}px`, width: "706px", fontSize: "36px", fontWeight: 700, lineHeight: "48px" });
      add(row, "span", "one", author.name);
      add(row, "span", "", duration(author.seconds), { flex: "none", fontWeight: 500 });
      rise(row, t + 0.1, { y: 18, d: 0.35 });
    });
  },
});
