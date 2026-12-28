// The top book as the star of the cover, the others billed below.
scene({
  id: "books", title: "Top books", seconds: 6, ground: "#F8C21C", show: (Y) => Y.topBooks.length > 0,
  build({ stage, tl, at, end, rise, Y }) {
    const strip = jacket(stage, this.ground), [first, ...rest] = Y.topBooks;
    spin(tl, burst(canvasSvg(stage), 265, 620, "#F5AE10", 20), at, end - at, 7);
    dots(stage, C.orange, { left: 0, top: "1200px", width: "1080px", height: "720px" }, "linear-gradient(transparent, #000)");
    strip();
    shout(tl, add(stage, "div", "col", "", { top: "284px" }), rest.length ? "Your top books!" : "Your top book!", at + 0.1, { cls: "loud", max: 124, color: C.red, turn: -1.5 });
    tl.fromTo(cover(stage, first.cover, 260, { position: "absolute", left: "126px", top: "432px" }), { rotation: -30, scale: 0.3, opacity: 0 }, { rotation: -4, scale: 1, opacity: 1, duration: 0.45, ease: "back.out(1.5)" }, at + 0.4);
    const text = add(stage, "div", "", "", { position: "absolute", left: "436px", top: "424px", width: "452px", height: "390px", display: "flex", flexDirection: "column", justifyContent: "center" });
    add(text, "p", "tall", first.title, { fontSize: "66px", lineHeight: 1.14, display: "-webkit-box", webkitLineClamp: 3, webkitBoxOrient: "vertical", overflow: "hidden" });
    add(text, "p", "small two", first.author, { marginTop: "10px", lineHeight: 1.15 });
    add(text, "p", "tall", duration(first.seconds), { fontSize: "50px", color: C.red, marginTop: "4px" });
    rise(text, at + 0.7);
    rest.forEach((book, i) => {
      const bar = add(stage, "div", "", "", { position: "absolute", left: "0", top: `${846 + i * 101}px`, width: "930px", height: "91px", background: [C.red, C.teal, C.blue, C.ink][i], color: C.paper, display: "flex", alignItems: "center", gap: "24px", padding: "0 42px 0 120px" });
      const names = add(bar, "div", "", "", { minWidth: 0, flex: 1 });
      add(names, "p", "tall one", book.title, { fontSize: "38px", lineHeight: 1.25 });
      add(names, "p", "one", book.author, { fontSize: "28px", fontWeight: 700, lineHeight: 1.15 });
      add(bar, "p", "tall", duration(book.seconds), { fontSize: "38px", color: C.yellow, flex: "none" });
      tl.fromTo(bar, { x: -1000 }, { x: 0, duration: 0.4, ease: "power4.out" }, at + 1.2 + i * 0.25);
    });
  },
});
