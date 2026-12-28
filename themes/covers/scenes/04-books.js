// The top book large, the other four lined up below it.
scene({
  id: "books", title: "Top books", seconds: 6, show: (Y) => Y.topBooks.length > 0, art: (Y) => Y.topBooks[0].cover,
  build({ stage, tl, at, rise, Y }) {
    const [first, ...rest] = Y.topBooks;
    ground(stage, tl, at, first.cover);
    rise(add(stage, "p", "col head", rest.length ? "Your top books" : "Your top book"), at + 0.2);
    const img = cover(stage, first.cover, 310, { position: "absolute", left: "120px", top: "408px" });
    tl.fromTo(img, { scale: 2.6, opacity: 0, x: 200, y: 240 }, { scale: 1, opacity: 1, x: 0, y: 0, duration: 0.8, ease: "power3.out" }, at + 0.2);
    const text = add(stage, "div", "", "", { position: "absolute", left: "466px", top: "408px", width: "422px", height: "465px", display: "flex", flexDirection: "column", justifyContent: "flex-end" });
    add(text, "p", "", first.title, { fontSize: "60px", fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1.02, display: "-webkit-box", webkitLineClamp: 4, webkitBoxOrient: "vertical", overflow: "hidden", paddingBottom: "8px" });
    add(text, "p", "small two", first.author, { fontWeight: 400, marginTop: "10px" });
    add(text, "p", "lead", duration(first.seconds), { marginTop: "10px" });
    rise(text, at + 0.6);
    rest.forEach((book, i) => {
      const item = add(stage, "div", "", "", { position: "absolute", left: `${120 + i * 198}px`, top: "912px", width: "174px" });
      cover(item, book.cover, 142);
      add(item, "p", "", duration(book.seconds), { fontSize: "32px", fontWeight: 600, lineHeight: "38px", marginTop: "14px" });
      add(item, "p", "two", book.title, { fontSize: "27px", fontWeight: 500, lineHeight: "31px" });
      tl.fromTo(item, { x: 900 }, { x: 0, duration: 0.8, ease: "power3.out" }, at + 1.1 + i * 0.16);
    });
  },
});
