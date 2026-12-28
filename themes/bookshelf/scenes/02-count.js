// One spine for every finished book, on as many shelves as it takes.
scene({
  id: "count", title: "Books finished", seconds: 5, show: (Y) => Y.booksFinished > 0,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), n = Y.booksFinished, rand = seeded(n), col = add(body, "div", "col", "", { top: "256px" });
    counter(tl, add(col, "p", "serif", "", { lineHeight: 1 }), n, at + 0.3, 310, 768, 1.5);
    rise(add(col, "p", "head", n === 1 ? "book finished" : "books finished", { marginTop: "8px" }), at + 0.4);
    if (Y.pages) rise(add(col, "p", "lead", plural(Y.pages, "page")), at + 0.6);
    const rows = n <= 26 ? 1 : n <= 80 ? 2 : n <= 180 ? 3 : n <= 400 ? 4 : 7, pitch = (BOARD - 770) / rows, view = canvasSvg(body), left = 100, wide = 808, each = Math.ceil(n / rows), w = Math.min(62, wide / each);
    shade(view);
    const all = [];
    for (let r = 0; r < rows; r++) {
      const base = 770 + (r + 1) * pitch;
      if (r < rows - 1) plank(view, base, 84, 840, rows > 4 ? 7 : 14);
      for (let i = 0; i < Math.min(each, n - r * each); i++) all.push(spine(view, left + i * w, base, w - Math.min(1.5, w * 0.15), Math.min(420, pitch - (rows > 4 ? 14 : 34)) * (0.74 + rand() * 0.26), pick(rand), rand));
    }
    place(tl, all, at + 0.5, 1.5);
  },
});
