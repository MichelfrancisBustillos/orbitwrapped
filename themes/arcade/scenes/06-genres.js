// A power meter for every genre.
scene({
  id: "genres", title: "Genres", seconds: 5.5, show: (Y) => Y.topGenres.length > 1,
  build({ stage, tl, at, Y }) {
    const head = add(stage, "div", "col"), genres = Y.topGenres.slice(0, 5);
    title(head, genreShare(Y), 66, C.yellow, C.pink);
    show(tl, head, at + 0.2);
    genres.forEach((genre, i) => {
      const y = 446 + i * 162, t = at + 0.4 + i * 0.3, label = add(stage, "p", "col small row", "", { top: `${y}px` });
      add(label, "span", "one", genre.name);
      add(label, "span", "", duration(genre.seconds), { flex: "none", color: NEON[i] });
      show(tl, label, t);
      meter(tl, stage, y + 54, genre.seconds / genres[0].seconds, NEON[i], t, 58);
    });
  },
});
