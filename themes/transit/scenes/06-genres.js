// Genres as lines that share a trunk, then branch off as far as their hours reach.
scene({
  id: "genres", title: "Genres", seconds: 5.5, show: (Y) => Y.topGenres.length > 1,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), genres = Y.topGenres.slice(0, 5), view = canvasSvg(body);
    sign(body, genreShare(Y));
    genres.forEach((genre, i) => {
      // The nearest line leaves the trunk first, so none cross. The sign covers the trunk's top.
      const x = 92 - i * 32, y = 540 + i * 160, end = 130 + Math.max(40, (730 * genre.seconds) / genres[0].seconds), t = at + 0.4 + i * 0.16;
      run(tl, view, `M${x} -40V${y - 44}L${x + 44} ${y}H${end}`, LINES[i], t, 1.1, 28);
      pop(tl, stop(view, end, y, 22), t + 1);
      const label = add(body, "p", "col row", "", { top: `${y - 76}px`, fontSize: "42px", fontWeight: 800, letterSpacing: "-0.02em", lineHeight: "52px", left: "150px", width: "738px" });
      add(label, "span", "one", genre.name);
      add(label, "span", "", duration(genre.seconds), { flex: "none", fontWeight: 600 });
      rise(label, t + 0.5, { y: 18, d: 0.35 });
    });
  },
});
