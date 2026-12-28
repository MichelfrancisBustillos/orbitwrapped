// A star for every finished book around the number.
scene({
  id: "count", title: "Books finished", seconds: 5.5, show: (Y) => Y.booksFinished > 0,
  build({ stage, tl, at, rise, Y }) {
    const MOST = 240, map = canvasSvg(stage), rand = randomFrom(Y.booksFinished), count = Y.booksFinished, whole = count <= MOST;
    const shown = Math.min(count, MOST), size = Math.max(9, Math.min(30, 190 / Math.sqrt(shown)));
    // Sunflower spacing keeps stars apart at any count.
    for (let i = 0; i < shown; i++) {
      const [x, y] = polar(504, 670, 300 + 120 * Math.sqrt((i + 0.5) / shown), i * 0.381966);
      twinkle(tl, star(map, x, y, size * (0.75 + rand() * 0.5), i % 5 ? C.ivory : C.gold), at + 0.2 + (i / shown) * 1.6);
    }
    const middle = add(stage, "div", "mid", "", { position: "absolute", left: "234px", top: "420px", width: "540px", height: "500px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" });
    const number = add(middle, "p", "title", "");
    countUp(tl, number, count, at + 0.2, 300, 480, 1.6);
    rise(number, at + 0.1);
    rise(add(middle, "p", "lead", count === 1 ? "book finished" : "books finished"), at + 0.7);
    if (Y.pages) rise(add(middle, "p", "small gold", plural(Y.pages, "page"), { marginTop: "10px" }), at + 1.1);
    if (whole) rise(add(stage, "p", "col mid small", count === 1 ? "One star, for the book you finished." : "One star for each.", { top: "1165px" }), at + 2.1);
  },
});
