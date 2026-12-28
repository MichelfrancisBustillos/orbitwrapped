// The most-read author, with the rest of the field below.
scene({
  id: "authors", title: "Top authors", seconds: 5, show: (Y) => Y.topAuthors.length > 0,
  build({ stage, tl, at, rise, Y }) {
    const [top, ...rest] = Y.topAuthors;
    const halo = add(stage, "div", "glow", "", { left: "-60px", top: "150px", width: "1100px", height: "1100px", background: "radial-gradient(circle, rgba(255,106,61,.38) 0, transparent 66%)" });
    tl.fromTo(halo, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.6, ease: "power3.out" }, at);
    const col = add(stage, "div", "col");
    rise(add(col, "p", "lead", top.books > 1 ? "You kept coming back to" : "You spent the most time with"), at);
    const words = top.name.split(" "), last = words.pop();
    const lines = [words.join(" "), last].filter(Boolean).map((text) => add(add(col, "div", "", "", { marginTop: "14px" }), "span", "display", text));
    fitAll(lines, 116);
    rise(lines, at + 0.2, { y: 60, d: 0.7, stagger: 0.12 });
    rise(add(col, "p", "lead gold", top.books ? `${duration(top.seconds)}, ${plural(top.books, "book")}` : duration(top.seconds), { marginTop: "26px" }), at + 0.7);
    const row = add(col, "div", "", "", { display: "flex", gap: "22px", marginTop: "36px" });
    top.covers.slice(0, 4).forEach((id, i) => tl.fromTo(cover(row, id, 140), { x: 500, rotation: 24, opacity: 0 }, { x: 0, rotation: 0, opacity: 1, duration: 0.8, ease: "power3.out" }, at + 0.7 + i * 0.1));
    const list = add(col, "div", "", "", { marginTop: "34px", width: "690px" });
    rest.slice(0, 4).forEach((author, i) => {
      const line = add(list, "p", "small", "", { display: "flex", justifyContent: "space-between", gap: "24px", padding: "8px 0" });
      add(line, "span", "one", author.name);
      add(line, "span", "dim", duration(author.seconds), { flex: "none" });
      rise(line, at + 1.4 + i * 0.14, { y: 18, d: 0.4 });
    });
  },
});
