// A shelf for every genre, filled as far as its share of the time.
scene({
  id: "genres", title: "Genres", seconds: 5.5, show: (Y) => Y.topGenres.length > 1,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), genres = Y.topGenres.slice(0, 5), pitch = 172, rand = seeded(genres.length + 3), view = canvasSvg(body), head = add(body, "div", "col", "", { top: "284px" });
    fit(add(head, "p", "head", genreShare(Y)), 92);
    rise(head, at + 0.2);
    shade(view);
    genres.forEach((genre, i) => {
      const base = BOARD - (genres.length - 1 - i) * pitch, t = at + 0.4 + i * 0.18;
      if (i < genres.length - 1) plank(view, base, 84, 840, 12);
      const row = books(view, 120, 120 + Math.max(24, (768 * genre.seconds) / genres[0].seconds), base, 104, 25, rand, [SPINES[0], SPINES[2], SPINES[5], SPINES[4], SPINES[6]][i]);
      place(tl, row, t, 0.6);
      const label = add(body, "p", "col row", "", { top: `${base - 154}px`, fontSize: "36px", fontWeight: 700, lineHeight: "46px" });
      add(label, "span", "one", genre.name);
      add(label, "span", "", duration(genre.seconds), { flex: "none" });
      rise(label, t, { y: 16, d: 0.35 });
    });
  },
});
