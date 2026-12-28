// The number over a wall of finished books that keeps moving.
scene({
  id: "count", title: "Books finished", seconds: 5, show: (Y) => Y.booksFinished > 0,
  build({ stage, tl, at, end, rise, Y }) {
    ground(stage, tl, at, artOf(this));
    if (SHELF.length) {
      const wall = add(stage, "div", "fill", "", { top: "900px", height: "1020px", overflow: "hidden", maskImage: "linear-gradient(transparent, #000 22%)" });
      for (let c = 0; c < 5; c++) {
        const column = add(wall, "div", "", "", { position: "absolute", left: `${-46 + c * 238}px`, top: `${c % 2 ? -170 : 0}px`, width: "220px" });
        for (let i = 0; i < 6; i++) cover(column, shelf(c * 5 + i * 2 + c), 220, { marginBottom: "18px" });
        tl.fromTo(column, { y: 620 + c * 50 }, { y: 60, duration: 0.9, ease: "power3.out" }, at + 0.15 + c * 0.05);
        tl.to(column, { y: c % 2 ? -60 : -110, duration: end - at - 1.1 - c * 0.05, ease: "none" }, at + 1.05 + c * 0.05);
      }
    }
    const col = add(stage, "div", "col");
    counter(tl, add(col, "p", "thin", "", { marginLeft: "-8px" }), Y.booksFinished, at + 0.3, 460, 768, 1.4);
    rise(add(col, "p", "head", Y.booksFinished === 1 ? "book finished" : "books finished", { marginTop: "18px" }), at + 0.6);
    if (Y.pages) rise(add(col, "p", "lead", plural(Y.pages, "page"), { marginTop: "16px" }), at + 0.9);
  },
});
