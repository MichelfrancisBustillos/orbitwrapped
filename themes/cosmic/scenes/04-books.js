// Top five books as a constellation.
scene({
  id: "books", title: "Top books", seconds: 6, show: (Y) => Y.topBooks.length > 0,
  build({ stage, tl, at, rise, Y }) {
    const many = Y.topBooks.length > 1;
    const links = canvasSvg(stage);
    const head = add(stage, "p", "display", many ? "The books that held you longest" : "The book that held you longest", { position: "absolute", left: "120px", top: "272px", width: "640px", fontSize: "60px" });
    rise(head, at, { d: 0.4 });
    const spots = [[240, 605, 220], [400, 850, 80], [180, 978, 80], [330, 1106, 80], [210, 1234, 80]];
    Y.topBooks.forEach((book, i) => {
      const [x, y, w] = spots[i], t = at + 0.1 + i * 0.4;
      if (i) {
        const [px, py] = spots[i - 1];
        const line = svg(links, "line", { x1: px, y1: py, x2: x, y2: y, stroke: COLOR.tide, "stroke-width": 4, pathLength: 100, "stroke-dasharray": 100 });
        tl.fromTo(line, { attr: { "stroke-dashoffset": 100 } }, { attr: { "stroke-dashoffset": 0 }, duration: 0.38, ease: "power1.inOut" }, t - 0.3);
      }
      const img = cover(stage, book.cover, w, { position: "absolute", left: `${x - w / 2}px`, top: `${y - w * 0.75}px` });
      const left = x + w / 2 + 26;
      const text = add(stage, "div", "", "", { position: "absolute", left: `${left}px`, top: `${y - (i ? 40 : 100)}px`, width: `${(i ? 860 : 888) - left}px` });
      const title = add(text, "p", i ? "one" : "", book.title, { fontSize: i ? "36px" : "48px", fontWeight: 700, lineHeight: 1.12 });
      if (!i) Object.assign(title.style, { display: "-webkit-box", webkitLineClamp: 3, webkitBoxOrient: "vertical", overflow: "hidden" });
      const by = add(text, "div", "", "", { display: i ? "flex" : "block", gap: "14px", fontSize: i ? "30px" : "36px", marginTop: i ? "2px" : "8px" });
      add(by, "p", "one dim", book.author);
      add(by, "p", "gold", duration(book.seconds), { fontWeight: 700, flex: "none" });
      tl.fromTo(img, { scale: 0 }, { scale: 1, duration: 0.55, ease: "back.out(1.6)" }, t);
      rise(text, t + 0.15, { y: 16, d: 0.4 });
    });
  },
});
