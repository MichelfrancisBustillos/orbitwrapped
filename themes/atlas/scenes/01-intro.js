// The year, its four digits drawn as constellations.
scene({
  id: "intro", title: "Opening", seconds: 5,
  build({ stage, tl, at, rise, Y }) {
    const DIGITS = [
      [[0.5, 0], [1, 0.4], [1, 1.2], [0.5, 1.6], [0, 1.2], [0, 0.4], [0.5, 0]],
      [[0.2, 0.35], [0.6, 0], [0.55, 0.8], [0.6, 1.6]],
      [[0, 0.4], [0.45, 0], [1, 0.35], [0.8, 0.85], [0, 1.6], [1, 1.55]],
      [[0, 0.15], [0.6, 0], [1, 0.4], [0.45, 0.75], [1, 1.15], [0.55, 1.6], [0, 1.4]],
      [[0.75, 1.6], [0.7, 0], [0, 1.05], [1, 1.1]],
      [[1, 0], [0.15, 0.05], [0.05, 0.7], [0.65, 0.6], [1, 1.1], [0.6, 1.6], [0, 1.45]],
      [[0.9, 0.1], [0.3, 0.4], [0, 1.05], [0.3, 1.55], [0.8, 1.55], [1, 1.1], [0.65, 0.8], [0, 1.05]],
      [[0, 0.05], [1, 0], [0.6, 0.8], [0.35, 1.6]],
      [[0.5, 0], [0.95, 0.35], [0.5, 0.75], [0, 1.2], [0.5, 1.6], [1, 1.2], [0.5, 0.75], [0.05, 0.35], [0.5, 0]],
      [[1, 0.55], [0.35, 0.8], [0, 0.45], [0.3, 0.05], [0.8, 0.05], [1, 0.55], [0.7, 1.2], [0.15, 1.6]],
    ];
    const col = add(stage, "div", "col mid");
    rise(add(col, "p", "lead", "The reading sky of"), at + 0.1);
    const name = add(col, "div", "", "", { marginTop: "6px", height: "150px", display: "flex", alignItems: "center", justifyContent: "center" });
    fit(add(name, "p", "title", Y.name), 150);
    rise(name, at + 0.25);
    const map = canvasSvg(stage), rand = randomFrom(Y.year);
    [...String(Y.year)].forEach((digit, i) => {
      const points = DIGITS[digit].map(([x, y]) => [138 + i * 200 + x * 132, 650 + (i % 2 ? 50 : 0) + y * 260]), t = at + 0.6 + i * 0.35;
      ink(tl, map, through(points), t + 0.25, 0.9, { "stroke-width": 5 });
      const seen = new Set();
      points.forEach(([x, y], n) => {
        if (seen.has(`${x},${y}`)) return;
        seen.add(`${x},${y}`);
        twinkle(tl, star(map, x, y, n === 1 ? 32 : 14 + rand() * 8), t + n * 0.09);
      });
    });
  },
});
