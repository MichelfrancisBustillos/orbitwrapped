// Each genre as a run of cards in the drawer, as long as its hours.
scene({
  id: "genres", title: "Genres", seconds: 5.5, show: (Y) => Y.topGenres.length > 1,
  build({ stage, tl, at, rise, Y }) {
    const body = card(stage, tl, at, C.buff), genres = Y.topGenres.slice(0, 5), papers = [C.salmon, C.blue, C.green, "#E9CF8E", "#E3B7B7"];
    fit(add(add(body, "div", "col", "", { top: "284px" }), "p", "title", genreShare(Y)), 124);
    rule(body, 416, C.red);
    rule(body, 424, C.red);
    genres.forEach((genre, i) => {
      const top = 452 + i * 160, t = at + 0.5 + i * 0.18, width = Math.max(27, (768 * genre.seconds) / genres[0].seconds);
      const label = add(body, "p", "col row small", "", { top: `${top}px`, fontSize: "44px" });
      add(label, "span", "one", genre.name);
      add(label, "span", "red", duration(genre.seconds), { flex: "none" });
      rise(label, t, { y: 20, d: 0.35 });
      const run = add(body, "div", "", "", { position: "absolute", left: "120px", top: `${top + 62}px`, width: `${width}px`, height: "78px", background: edges(papers[i], 90), outline: `3px solid ${C.ink}` });
      tl.fromTo(run, { clipPath: "inset(-4px calc(100% + 4px) -4px -4px)" }, { clipPath: "inset(-4px -1% -4px -4px)", duration: 0.8, ease: "power2.out" }, t + 0.1);
    });
  },
});
