// A rose with a petal for each genre. Petal area follows the hours, and each has its own engraver's shading.
scene({
  id: "genres", title: "Genres", seconds: 5.5, show: (Y) => Y.topGenres.length > 1,
  build({ stage, tl, at, rise, Y }) {
    const genres = Y.topGenres.slice(0, 5), map = canvasSvg(stage), defs = svg(map, "defs"), x = 504, y = 730, n = genres.length;
    headline(rise, stage, `${Math.round((100 * genres[0].seconds) / Y.seconds)}% ${genres[0].name}`, 120, at + 0.05);
    const fills = [C.gold, hatch(defs, "g1", C.red, 9, 45, 4), hatch(defs, "g2", C.blue, 12, -30, 3), hatch(defs, "g3", C.ivory, 9, 90, 2), hatch(defs, "g4", C.gold, 16, 0, 3)];
    const colors = [C.gold, C.red, C.blue, C.ivory, C.gold];
    for (const r of [87, 174, 261]) ink(tl, map, circle(x, y, r), at + 0.1, 0.8, { "stroke-width": 1.5, "stroke-opacity": 0.7 });
    genres.forEach((genre, i) => {
      const r = Math.max(40, 261 * Math.sqrt(genre.seconds / genres[0].seconds)), t = at + 0.5 + i * 0.22;
      // Grows from the rose's middle, so the scaling needs that origin.
      const petal = svg(map, "g");
      svg(petal, "path", { d: wedge(x, y, 0.01, r, (i - 0.46) / n, (i + 0.46) / n), fill: C.night });
      svg(petal, "path", { d: wedge(x, y, 0.01, r, (i - 0.46) / n, (i + 0.46) / n), fill: fills[i], stroke: colors[i], "stroke-width": 4, "stroke-linejoin": "round" });
      tl.fromTo(petal, { scale: 0, svgOrigin: `${x} ${y}` }, { scale: 1, duration: 0.8, ease: "expo.out" }, t);
      const row = add(stage, "p", "small row", "", { position: "absolute", left: "120px", top: `${1010 + i * 48}px`, width: "768px" });
      const name = add(row, "span", "", "", { display: "flex", alignItems: "center", gap: "18px", minWidth: 0 });
      const swatch = svg(name, "svg", { width: 40, height: 28, fill: "none", style: "flex:none" });
      svg(swatch, "rect", { x: 2, y: 2, width: 36, height: 24, fill: fills[i], stroke: colors[i], "stroke-width": 3 });
      add(name, "span", "one", genre.name);
      add(row, "span", "", duration(genre.seconds), { flex: "none" });
      rise(row, t + 0.15, { y: 18, d: 0.35 });
    });
    twinkle(tl, star(map, x, y, 30), at + 0.4);
  },
});
