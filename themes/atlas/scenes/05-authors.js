// The top author as a constellation with a star for each book.
scene({
  id: "authors", title: "Top authors", seconds: 5.5, show: (Y) => Y.topAuthors.length > 0,
  build({ stage, tl, at, rise, Y }) {
    const MOST = 12, [top, ...rest] = Y.topAuthors, map = canvasSvg(stage);
    const col = add(stage, "div", "col");
    rise(add(col, "p", "lead", top.books > 1 ? "You kept coming back to" : "You spent the most time with"), at + 0.05);
    const parts = top.name.split(" "), last = parts.pop();
    const lines = [parts.join(" "), last].filter(Boolean).map((text) => add(add(col, "div"), "p", "title", text));
    fitAll(lines, 150, 768);
    rise(lines.map((l) => l.parentNode), at + 0.2, { stagger: 0.12 });
    rise(add(col, "p", "small gold", top.books ? `${duration(top.seconds)}, ${plural(top.books, "book")}` : duration(top.seconds), { marginTop: "20px" }), at + 0.6);

    const figure = (count, seed, box) => {
      const rand = randomFrom(seed);
      return Array.from({ length: count }, (_, i) => [box.x + (count > 1 ? (i / (count - 1)) * box.w : box.w / 2), box.y + (count > 1 ? (i % 2 ? 0.55 + rand() * 0.45 : rand() * 0.45) : 0.5) * box.h]);
    };
    const count = Math.max(1, Math.min(top.books, MOST));
    const points = figure(count, seedOf(top.name), top.covers.length ? { x: 160, y: 770, w: 690, h: 70 } : { x: 180, y: 780, w: 650, h: 190 });
    if (count > 1) ink(tl, map, through(points), at + 0.8, 1.2);
    points.forEach(([x, y], i) => twinkle(tl, star(map, x, y, i % 3 ? 20 : 32, C.gold), at + 0.7 + (i / count) * 1.2));
    top.covers.slice(0, 4).forEach((id, i) => rise(cover(stage, id, 104, { position: "absolute", left: `${127 + i * 136}px`, top: "880px" }), at + 1.2 + i * 0.1));

    rest.slice(0, 4).forEach((author, i) => {
      const y = 1058 + i * 47, small = Math.max(1, Math.min(author.books, 6));
      const dots = figure(small, seedOf(author.name), { x: 132, y: y + 8, w: small > 1 ? 20 * small : 24, h: 28 }), t = at + 1.8 + i * 0.15;
      if (small > 1) ink(tl, map, through(dots), t, 0.4, { "stroke-width": 2 });
      dots.forEach(([a, b]) => twinkle(tl, star(map, a, b, 9), t));
      const line = add(stage, "p", "small row", "", { position: "absolute", left: "290px", top: `${y}px`, width: "598px" });
      add(line, "span", "one", author.name, { fontWeight: 400 });
      add(line, "span", "gold", duration(author.seconds), { flex: "none" });
      rise(line, t, { y: 18, d: 0.35 });
    });
  },
});
