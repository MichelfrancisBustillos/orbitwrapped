// The top author's own guide card, with the others under "See also".
scene({
  id: "authors", title: "Top authors", seconds: 5.5, show: (Y) => Y.topAuthors.length > 0,
  build({ stage, tl, at, rise, Y }) {
    const body = card(stage, tl, at, C.green, true), [top, ...rest] = Y.topAuthors, col = add(body, "div", "col");
    rise(add(col, "p", "lead", authorLead(top)), at + 0.4);
    const parts = top.name.split(" "), last = parts.pop();
    const lines = [parts.join(" "), last].filter(Boolean).map((text) => add(add(col, "div"), "p", "title", text));
    fitAll(lines, 165, 768);
    rise(lines.map((l) => l.parentNode), at + 0.5, { stagger: 0.12 });
    rise(add(col, "p", "small red", authorTotal(top), { marginTop: "18px" }), at + 0.8);
    if (top.covers.length) {
      const row = add(col, "div", "", "", { display: "flex", gap: "20px", marginTop: "24px" });
      top.covers.slice(0, 4).forEach((id, i) => tl.fromTo(cover(row, id, 128), { opacity: 0, y: 60, rotation: 6 }, { opacity: 1, y: 0, rotation: [-1.5, 1, -0.5, 2][i], duration: 0.45, ease: "power3.out" }, at + 0.95 + i * 0.1));
    }
    if (!rest.length) return;
    const list = add(body, "div", "col", "", { top: "auto", bottom: "672px" });
    rise(add(list, "p", "", "See also", { fontSize: "38px", lineHeight: 1.1 }), at + 1.4);
    rest.slice(0, 4).forEach((author, i) => {
      const line = add(list, "p", "small row", "", { borderTop: `3px solid ${i ? C.rule : C.red}`, fontSize: "36px", lineHeight: "43px" });
      add(line, "span", "one", author.name);
      add(line, "span", "", duration(author.seconds), { flex: "none", fontWeight: 400 });
      rise(line, at + 1.5 + i * 0.13, { y: 18, d: 0.35 });
    });
  },
});
