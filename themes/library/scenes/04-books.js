// The top five as entries on a ruled card.
scene({
  id: "books", title: "Top books", seconds: 6, show: (Y) => Y.topBooks.length > 0,
  build({ stage, tl, at, rise, Y }) {
    const body = card(stage, tl, at, C.buff), [first, ...rest] = Y.topBooks;
    add(body, "p", "col head", rest.length ? "Your top books" : "Your top book", { top: "282px" });
    rule(body, 394, C.red);
    rule(body, 402, C.red);
    const img = cover(body, first.cover, 230, { position: "absolute", left: "120px", top: "432px" });
    tl.fromTo(img, { opacity: 0, rotation: -8, x: -80 }, { opacity: 1, rotation: -2, x: 0, duration: 0.5, ease: "power3.out" }, at + 0.55);
    const text = add(body, "div", "", "", { position: "absolute", left: "390px", top: "432px", width: "498px", height: "345px", display: "flex", flexDirection: "column", justifyContent: "center" });
    add(text, "p", "typed", first.title, { fontSize: "56px", lineHeight: 1.02, display: "-webkit-box", webkitLineClamp: 3, webkitBoxOrient: "vertical", overflow: "hidden", paddingBottom: "1px" });
    add(text, "p", "two", first.author, { fontSize: "40px", lineHeight: 1.1, marginTop: "6px" });
    add(text, "p", "small red", duration(first.seconds), { marginTop: "4px" });
    rise(text, at + 0.7);
    rest.forEach((book, i) => {
      const top = 806 + i * 110;
      rule(body, top);
      const row = add(body, "div", "row col", "", { top: `${top + 8}px`, height: "96px", alignItems: "center" }), names = add(row, "div", "", "", { minWidth: 0 });
      add(names, "p", "one typed", book.title, { fontSize: "42px", lineHeight: 1.15 });
      add(names, "p", "one", book.author, { fontSize: "34px", lineHeight: 1.1 });
      add(row, "p", "small red", duration(book.seconds), { flex: "none", fontSize: "36px" });
      rise(row, at + 1.2 + i * 0.3, { y: 20, d: 0.4 });
    });
  },
});
