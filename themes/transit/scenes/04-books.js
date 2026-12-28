// The top five as stops down one line.
scene({
  id: "books", title: "Top books", seconds: 6, show: (Y) => Y.topBooks.length > 0,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), [first, ...rest] = Y.topBooks, view = canvasSvg(body), x = 150, ys = [588, 852, 956, 1060, 1164].slice(0, Y.topBooks.length);
    sign(body, rest.length ? "Your top books" : "Your top book");
    run(tl, view, `M${x} 440V${rest.length ? ys.at(-1) : 720}`, C.green, at + 0.4, 1.5, 34);
    ys.forEach((y, i) => pop(tl, stop(view, x, y, i ? 20 : 34), at + 0.6 + i * 0.28));
    const img = cover(body, first.cover, 200, { position: "absolute", left: "222px", top: "450px" });
    rise(img, at + 0.6);
    const text = add(body, "div", "", "", { position: "absolute", left: "456px", top: "440px", width: "432px", height: "320px", display: "flex", flexDirection: "column", justifyContent: "center" });
    add(text, "p", "", first.title, { fontSize: "54px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.02, display: "-webkit-box", webkitLineClamp: 3, webkitBoxOrient: "vertical", overflow: "hidden", paddingBottom: "7px" });
    add(text, "p", "two", first.author, { fontSize: "34px", fontWeight: 500, lineHeight: 1.15, marginTop: "6px" });
    add(text, "p", "lead", duration(first.seconds), { marginTop: "6px" });
    rise(text, at + 0.7);
    rest.forEach((book, i) => {
      const row = add(body, "div", "row", "", { position: "absolute", left: "222px", top: `${ys[i + 1] - 43}px`, width: "666px", height: "86px", alignItems: "center" }), names = add(row, "div", "", "", { minWidth: 0 });
      add(names, "p", "one", book.title, { fontSize: "40px", fontWeight: 800, letterSpacing: "-0.025em", lineHeight: 1.15 });
      add(names, "p", "one", book.author, { fontSize: "30px", fontWeight: 500, lineHeight: 1.2 });
      add(row, "p", "small", duration(book.seconds), { flex: "none" });
      rise(row, at + 0.95 + i * 0.28, { y: 20, d: 0.4 });
    });
  },
});
