// The top book large, the other four as bars that shoot in from the edge.
scene({
  id: "books", title: "Top books", seconds: 6, ground: "#FFF6E3", show: (Y) => Y.topBooks.length > 0,
  build({ stage, tl, at, rise, Y }) {
    paint(stage, C.paper);
    const [first, ...rest] = Y.topBooks;
    const col = add(stage, "div", "col");
    slam(tl, col, rest.length ? "Your top books" : "Your top book", at + 0.05, { max: 100 });
    const img = cover(stage, first.cover, 290, { position: "absolute", left: "120px", top: "415px" });
    tl.fromTo(img, { x: -600, rotation: -25 }, { x: 0, rotation: -3, duration: 0.7, ease: "expo.out" }, at + 0.3);
    const text = add(stage, "div", "", "", { position: "absolute", left: "450px", top: "405px", width: "438px" });
    const one = add(text, "p", "huge", "1", { fontSize: "210px", color: C.tomato, marginLeft: "-8px" });
    tl.fromTo(one, { scale: 0 }, { scale: 1, duration: 0.5, ease: "back.out(2)" }, at + 0.5);
    const title = add(text, "p", "", first.title, { fontSize: "52px", fontWeight: 900, letterSpacing: "-0.025em", lineHeight: 1, marginTop: "14px", display: "-webkit-box", webkitLineClamp: 3, webkitBoxOrient: "vertical", overflow: "hidden", paddingBottom: "6px" });
    rise([title, add(text, "p", "small one", first.author, { marginTop: "8px" }), add(text, "p", "small", duration(first.seconds), { fontWeight: 900 })], at + 0.65, { stagger: 0.08, d: 0.4 });
    const looks = [[C.blue, C.paper], [C.lemon, C.ink], [C.pink, C.ink], [C.forest, C.paper]];
    rest.forEach((book, i) => {
      const [ground, color] = looks[i];
      const bar = add(stage, "div", "", "", { position: "absolute", left: "0", top: `${878 + i * 94}px`, width: "920px", height: "94px", background: ground, color, display: "flex", alignItems: "center", gap: "24px", padding: "0 32px 0 120px" });
      add(bar, "span", "huge", i + 2, { fontSize: "76px", width: "52px", flex: "none" });
      const names = add(bar, "div", "", "", { minWidth: 0, flex: 1 });
      add(names, "p", "one", book.title, { fontSize: "36px", fontWeight: 800, lineHeight: 1.15 });
      add(names, "p", "one", book.author, { fontSize: "28px", fontWeight: 700, lineHeight: 1.15 });
      add(bar, "span", "small", duration(book.seconds), { fontWeight: 800, flex: "none", fontSize: "32px" });
      tl.fromTo(bar, { x: i % 2 ? 1100 : -1000 }, { x: 0, duration: 0.55, ease: "expo.out" }, at + 1.3 + i * 0.28);
    });
  },
});
