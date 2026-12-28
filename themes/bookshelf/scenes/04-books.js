// The top books as a pile, the first of them standing on top.
scene({
  id: "books", title: "Top books", seconds: 6, show: (Y) => Y.topBooks.length > 0,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), [first, ...rest] = Y.topBooks, base = BOARD - rest.length * 98;
    rise(add(body, "p", "col head", rest.length ? "The top of your pile" : "Your top book", { top: "280px" }), at + 0.2);
    const view = add(body, "div", "", "", { position: "absolute", left: "150px", top: `${base - 450}px`, display: "flex", gap: "40px", alignItems: "center", width: "738px" });
    cover(view, first.cover, 300);
    const text = add(view, "div", "", "", { minWidth: 0 });
    add(text, "p", "serif", first.title, { fontSize: "64px", display: "-webkit-box", webkitLineClamp: 4, webkitBoxOrient: "vertical", overflow: "hidden", paddingBottom: "6px" });
    add(text, "p", "small two", first.author, { marginTop: "8px" });
    add(text, "p", "serif", duration(first.seconds), { fontSize: "54px", color: C.brass, marginTop: "10px" });
    rest.forEach((book, i) => {
      const el = flat(body, 120 + [0, 14, -6, 8][i], base + i * 98, 754, 97, SPINES[[1, 6, 5, 7][i]]), names = add(el, "div", "", "", { minWidth: 0, flex: 1 });
      add(names, "p", "serif one", book.title, { fontSize: "42px", lineHeight: 1.12 });
      add(names, "p", "one", book.author, { fontSize: "28px", fontWeight: 600, lineHeight: 1.2 });
      add(el, "p", "serif", duration(book.seconds), { fontSize: "38px", flex: "none" });
      drop(tl, el, at + 0.5 + (rest.length - 1 - i) * 0.25);
    });
    drop(tl, view, at + 0.6 + rest.length * 0.25);
  },
});
