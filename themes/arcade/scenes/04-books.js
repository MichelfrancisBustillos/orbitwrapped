// The table of high scores.
scene({
  id: "books", title: "Top books", seconds: 6, show: (Y) => Y.topBooks.length > 0,
  build({ stage, tl, at, Y }) {
    const [first, ...rest] = Y.topBooks, head = add(stage, "div", "col");
    title(head, rest.length ? "HIGH SCORES" : "HIGH SCORE", 68, C.yellow, C.pink);
    show(tl, head, at + 0.2);
    const best = add(stage, "div", "col", "", { top: "408px", display: "flex", gap: "32px", alignItems: "center" });
    cover(best, first.cover, 176);
    const text = add(best, "div", "", "", { minWidth: 0, flex: 1 });
    add(text, "p", "", first.title, { fontSize: "36px", lineHeight: 1.35, color: C.yellow, display: "-webkit-box", webkitLineClamp: 3, webkitBoxOrient: "vertical", overflow: "hidden" });
    add(text, "p", "small one", first.author, { marginTop: "10px" });
    add(text, "p", "lead", duration(first.seconds), { color: C.green, marginTop: "4px" });
    slide(tl, best, at + 2.1);
    rest.forEach((book, i) => {
      const row = add(stage, "div", "col", "", { top: `${706 + i * 134}px`, display: "flex", gap: "28px" });
      add(row, "p", "", ["2ND", "3RD", "4TH", "5TH"][i], { fontSize: "30px", lineHeight: 1.5, color: NEON[[2, 0, 4, 5][i]], width: "96px", flex: "none" });
      const names = add(row, "div", "", "", { minWidth: 0, flex: 1 });
      add(names, "p", "one", book.title, { fontSize: "29px", lineHeight: 1.55 });
      const line = add(names, "p", "row", "", { fontSize: "26px", lineHeight: 1.6, color: "#B9B9DA", gap: "16px" });
      add(line, "span", "one", book.author);
      add(line, "span", "", duration(book.seconds), { flex: "none", color: C.green });
      slide(tl, row, at + 0.5 + (rest.length - 1 - i) * 0.4);
    });
  },
});
