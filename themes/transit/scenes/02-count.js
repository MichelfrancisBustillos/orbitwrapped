// A line with a stop for every finished book.
scene({
  id: "count", title: "Books finished", seconds: 5.5, show: (Y) => Y.booksFinished > 0,
  build({ stage, tl, at, rise, Y }) {
    const MOST = 240, body = arrive(stage, tl, at), count = Y.booksFinished, shown = Math.min(count, MOST), col = add(body, "div", "col");
    counter(tl, add(col, "p", "big", ""), count, at + 0.2, 330, 768, 1.8);
    rise(add(col, "p", "big", count === 1 ? "book finished" : "books finished", { fontSize: "92px", marginTop: "18px" }), at + 0.4);
    if (Y.pages) rise(add(col, "p", "lead", plural(Y.pages, "page"), { marginTop: "18px" }), at + 0.7);
    // The line turns back at both sides, so the stops keep their order.
    const view = canvasSvg(body), across = Math.max(2, Math.ceil(Math.sqrt(shown * 1.9))), rows = Math.ceil(shown / across), gap = Math.min(96, 700 / (across - 1)), tall = Math.min(110, 340 / Math.max(1, rows - 1)), top = 850;
    const place = (i) => [150 + (Math.floor(i / across) % 2 ? across - 1 - (i % across) : i % across) * gap, top + Math.floor(i / across) * tall];
    const points = Array.from({ length: shown }, (_, i) => place(i)), size = Math.min(20, gap * 0.3);
    if (shown > 1) run(tl, view, `M${points.map((p) => p.join(" ")).join("L")}`, C.red, at + 0.7, 1.9, Math.min(26, gap * 0.42));
    points.forEach(([x, y], i) => pop(tl, stop(view, x, y, size), at + 0.7 + (i / shown) * 1.8, 0.2));
  },
});
