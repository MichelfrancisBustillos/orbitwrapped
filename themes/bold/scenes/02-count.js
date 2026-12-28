// One enormous number between two rows of covers.
scene({
  id: "count", title: "Books finished", seconds: 5, ground: "#FFD21F", show: (Y) => Y.booksFinished > 0,
  build({ stage, tl, at, rise, Y }) {
    paint(stage, C.lemon);
    if (Y.covers.length) {
      const row = (ids) => (el) => ids.forEach((id) => cover(el, id, 230, { marginRight: "18px" }));
      const half = Math.ceil(Y.covers.length / 2);
      const above = strip(tl, stage, { at, seconds: 5, top: -90, speed: -190, make: row(Y.covers.slice(0, half)) });
      const below = strip(tl, stage, { at, seconds: 5, top: 1310, speed: 190, make: row(Y.covers.slice(half).concat(Y.covers.slice(0, half))) });
      tl.fromTo(above, { y: -400 }, { y: 0, duration: 0.6, ease: "expo.out" }, at + 0.1);
      tl.fromTo(below, { y: 700 }, { y: 0, duration: 0.6, ease: "expo.out" }, at + 0.1);
    }
    const col = add(stage, "div", "col", "", { top: "350px", height: "850px", display: "flex", flexDirection: "column", justifyContent: "center" });
    const number = add(col, "p", "huge", "");
    number.style.alignSelf = "flex-start";
    countUp(tl, number, Y.booksFinished, at + 0.1, 640);
    tl.fromTo(number, { scale: 0.4, transformOrigin: "0% 100%" }, { scale: 1, duration: 0.9, ease: "expo.out" }, at + 0.05);
    slam(tl, col, Y.booksFinished === 1 ? "book finished" : "books finished", at + 0.7, { max: 124, style: { marginTop: "50px" } });
    if (Y.pages) rise(add(col, "p", "lead", plural(Y.pages, "page"), { marginTop: "34px" }), at + 1.3);
  },
});
