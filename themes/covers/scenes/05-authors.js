// The top author and the covers of their books.
scene({
  id: "authors", title: "Top authors", seconds: 5.5, show: (Y) => Y.topAuthors.length > 0, art: (Y) => Y.topAuthors[0].covers.at(-1),
  build({ stage, tl, at, rise, Y }) {
    const [top, ...rest] = Y.topAuthors, col = add(stage, "div", "col", "", { zIndex: 1 });
    ground(stage, tl, at, artOf(this));
    rise(add(col, "p", "lead", authorLead(top)), at + 0.2);
    const parts = top.name.split(" "), last = parts.pop();
    const lines = [parts.join(" "), last].filter(Boolean).map((text) => add(add(col, "div", "", "", { marginTop: "6px" }), "p", "thin", text, { lineHeight: 1 }));
    fitAll(lines, 150, 768);
    rise(lines.map((l) => l.parentNode), at + 0.35, { stagger: 0.12, y: 60 });
    rise(add(col, "p", "lead", authorTotal(top), { marginTop: "18px" }), at + 0.7);
    const books = top.covers.slice(0, 4), width = 174;
    books.forEach((id, i) => {
      const img = cover(stage, id, width, { position: "absolute", left: `${120 + i * 198}px`, top: "768px" });
      tl.fromTo(img, { x: -900, rotation: -20 }, { x: 0, rotation: 0, duration: 0.8, ease: "power3.out" }, at + 0.8 + (books.length - i) * 0.09);
    });
    const list = add(stage, "div", "col", "", { top: books.length ? "1050px" : "760px" });
    rest.slice(0, 4).forEach((author, i) => {
      const line = add(list, "p", "small row", "", { lineHeight: "49px" });
      add(line, "span", "one", author.name);
      add(line, "span", "", duration(author.seconds), { flex: "none", fontWeight: 400 });
      rise(line, at + 1.6 + i * 0.13, { y: 18, d: 0.35 });
    });
  },
});
