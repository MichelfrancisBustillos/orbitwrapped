// The five longest-read books, each a star as bright as its hours.
scene({
  id: "books", title: "Top books", seconds: 6, show: (Y) => Y.topBooks.length > 0,
  build({ stage, tl, at, rise, Y }) {
    const books = Y.topBooks, [first, ...rest] = books;
    headline(rise, stage, rest.length ? "Your brightest books" : "Your brightest book", 96, at + 0.05);
    const map = canvasSvg(stage), tops = [610, 815, 925, 1035, 1145], xs = [205, 160, 236, 168, 226];
    const points = books.map((_, i) => [xs[i], tops[i] + (i ? 44 : 0)]);
    if (rest.length) ink(tl, map, through(points), at + 0.9, 1.7, { "stroke-dasharray": "1 1" });
    books.forEach((book, i) => twinkle(tl, star(map, ...points[i], Math.max(18, 84 * Math.sqrt(book.seconds / first.seconds) * (i ? 0.55 : 1)), i ? C.ivory : C.gold), at + 0.4 + i * 0.4));
    const lead = add(stage, "div", "", "", { position: "absolute", left: "330px", top: "440px", width: "558px", height: "330px", display: "flex", gap: "36px", alignItems: "center" });
    cover(lead, first.cover, 200);
    const text = add(lead, "div", "", "", { minWidth: 0 });
    add(text, "p", "", first.title, { fontSize: "56px", lineHeight: 1.02, display: "-webkit-box", webkitLineClamp: 3, webkitBoxOrient: "vertical", overflow: "hidden", paddingBottom: "8px" });
    add(text, "p", "small two", first.author, { fontWeight: 400 });
    add(text, "p", "small gold", duration(first.seconds));
    rise(lead, at + 0.6);
    rest.forEach((book, i) => {
      const row = add(stage, "div", "row", "", { position: "absolute", left: "330px", top: `${tops[i + 1]}px`, width: "558px", alignItems: "center" });
      const names = add(row, "div", "", "", { minWidth: 0 });
      add(names, "p", "one", book.title, { fontSize: "42px", lineHeight: 1.1 });
      add(names, "p", "one", book.author, { fontSize: "32px", lineHeight: 1.15, color: C.blue });
      add(row, "p", "gold", duration(book.seconds), { flex: "none", fontSize: "34px", fontWeight: 700 });
      rise(row, at + 1 + i * 0.4, { d: 0.4 });
    });
  },
});
