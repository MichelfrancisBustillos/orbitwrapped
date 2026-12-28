// Genres as thick bars from the left edge.
scene({
  id: "genres", title: "Genres", seconds: 5, ground: "#14110F", show: (Y) => Y.topGenres.length > 1,
  build({ stage, tl, at, rise, Y }) {
    paint(stage, C.ink, C.paper);
    const genres = Y.topGenres.slice(0, 5), colors = [C.lemon, C.tomato, C.pink, C.teal, C.lilac];
    slam(tl, add(stage, "div", "col"), `${Math.round((100 * genres[0].seconds) / Y.seconds)}% ${genres[0].name}`, at + 0.05, { max: 130 });
    genres.forEach((genre, i) => {
      const t = at + 0.35 + i * 0.16, top = 450 + i * 160;
      const bar = add(stage, "div", "", "", { position: "absolute", left: "0", top: `${top + 54}px`, width: `${120 + Math.max(10, (768 * genre.seconds) / genres[0].seconds)}px`, height: "82px", background: colors[i] });
      tl.fromTo(bar, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 0.9, ease: "expo.out" }, t);
      const label = add(stage, "p", "row", "", { position: "absolute", left: "120px", top: `${top}px`, width: "768px", fontSize: "42px", fontWeight: 800, lineHeight: "50px" });
      add(label, "span", "one", genre.name);
      add(label, "span", "", duration(genre.seconds), { flex: "none" });
      rise(label, t + 0.1, { y: 20, d: 0.35 });
    });
  },
});
