// Each genre as a strip cut from a cover, as long as its hours.
scene({
  id: "genres", title: "Genres", seconds: 5.5, show: (Y) => Y.topGenres.length > 1,
  build({ stage, tl, at, rise, Y }) {
    ground(stage, tl, at, artOf(this));
    const genres = Y.topGenres.slice(0, 5), head = add(stage, "div", "col");
    fit(add(head, "p", "thin", genreShare(Y), { lineHeight: 1 }), 130);
    rise(head, at + 0.2);
    genres.forEach((genre, i) => {
      const top = 452 + i * 160, t = at + 0.5 + i * 0.16;
      const strip = filled(stage, shelf(i * 3), { left: "0", top: `${top + 54}px`, width: `${120 + Math.max(16, (768 * genre.seconds) / genres[0].seconds)}px`, height: "82px", borderRadius: "0 5px 5px 0" });
      tl.fromTo(strip, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.9, ease: "power3.out" }, t);
      const label = add(stage, "p", "col row small", "", { top: `${top}px`, fontSize: "40px" });
      add(label, "span", "one", genre.name);
      add(label, "span", "", duration(genre.seconds), { flex: "none", fontWeight: 400 });
      rise(label, t + 0.1, { y: 20, d: 0.35 });
    });
  },
});
