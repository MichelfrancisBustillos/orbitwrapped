// One tally mark for every finished book.
scene({
  id: "count", title: "Books finished", seconds: 5.5, show: (Y) => Y.booksFinished > 0,
  build({ stage, tl, at, rise, Y }) {
    const MOST = 250, count = Y.booksFinished, shown = Math.min(count, MOST), body = card(stage, tl, at, C.blue);
    const top = add(body, "div", "col");
    const number = add(top, "p", "title", "", { marginTop: "-20px" });
    counter(tl, number, count, at + 0.4, 360, 768, 1.8);
    rise(add(top, "p", "head", count === 1 ? "book finished" : "books finished", { marginTop: "10px" }), at + 0.6);
    if (Y.pages) rise(add(top, "p", "small red", plural(Y.pages, "page"), { marginTop: "12px" }), at + 0.9);
    rule(body, 796, C.red);
    rule(body, 804, C.red);
    // The largest groups that still fit in 768 by 400.
    const groups = Math.ceil(shown / 5);
    let size = 130;
    while (Math.floor(768 / size) * Math.floor(400 / (size * 0.9)) < groups) size--;
    const across = Math.floor(768 / size), map = canvasSvg(body), rand = seeded(count);
    for (let i = 0; i < shown; i++) {
      const group = Math.floor(i / 5), n = i % 5, x = 120 + (group % across) * size, y = 842 + Math.floor(group / across) * size * 0.9, h = size * 0.66, step = size * 0.17, lean = (rand() - 0.5) * size * 0.05;
      const d = n < 4 ? `M${x + step * (n + 0.5) + lean} ${y}L${x + step * (n + 0.5) - lean} ${y + h}` : `M${x - step * 0.1} ${y + h * 0.82}L${x + step * 4.1} ${y + h * 0.2}`;
      const mark = svg(map, "path", { d, stroke: n < 4 ? C.ink : C.red, "stroke-width": Math.max(3, size / 17), "stroke-linecap": "round", pathLength: 1, "stroke-dasharray": "1 1.1" });
      tl.fromTo(mark, { strokeDashoffset: 1.05, opacity: 0 }, { strokeDashoffset: 0, opacity: 1, duration: 0.12, ease: "none" }, at + 0.7 + (i / shown) * 2);
    }
  },
});
