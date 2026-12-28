// One invader for every finished book.
scene({
  id: "count", title: "Books finished", seconds: 5, show: (Y) => Y.booksFinished > 0,
  build({ stage, tl, at, end, Y }) {
    const n = Y.booksFinished, col = add(stage, "div", "col"), number = add(col, "p", "", "", { color: C.yellow, lineHeight: 1.2 });
    counter(tl, number, n, at + 0.2, 230, 750, 1.5);
    number.style.textShadow = `14px 14px 0 ${C.pink}`;
    show(tl, add(col, "p", "head", n === 1 ? "book finished" : "books finished", { marginTop: "26px" }), at + 0.4);
    if (Y.pages) show(tl, add(col, "p", "lead", plural(Y.pages, "page"), { color: C.cyan, marginTop: "10px" }), at + 0.7);
    const top = 760, height = 470;
    let size = 130;
    while (Math.floor(768 / size) * Math.floor(height / (size * 0.85)) < n) size -= 0.5;
    const each = Math.floor(768 / size), fleet = svg(canvasSvg(stage), "g"), all = Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / each);
      return sprite(fleet, INVADERS[row % 3], (size * 0.8) / 11, NEON[row % 6], 120 + (i % each) * size, top + row * size * 0.85);
    });
    tl.fromTo(all, { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: 1.5 / n }, at + 0.4);
    tl.fromTo(fleet, { x: -24 }, { x: 24, duration: 1.2, repeat: Math.ceil((end - at) / 1.2), yoyo: true, ease: jump(4) }, at);
  },
});
