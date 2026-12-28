// Genres as slanted slashes of ink.
scene({
  id: "genres", title: "Genres", seconds: 5.5, ground: "#F6E3B4", show: (Y) => Y.topGenres.length > 1,
  build({ stage, tl, at, rise, Y }) {
    const strip = jacket(stage, this.ground), genres = Y.topGenres.slice(0, 5), colors = [C.red, C.orange, C.yellow, C.teal, C.blue];
    dots(stage, C.pink, { left: 0, top: "196px", width: "1080px", height: "1724px" }, "linear-gradient(160deg, #000 -10%, transparent 45%, transparent 60%, #000 105%)");
    strip();
    shout(tl, add(stage, "div", "col", "", { top: "290px" }), `${genreShare(Y)}!`, at + 0.1, { cls: "loud", max: 150, color: C.red, turn: -1.5 });
    genres.forEach((genre, i) => {
      const top = 464 + i * 157, t = at + 0.4 + i * 0.17, bar = add(stage, "div", "", "", { position: "absolute", left: "-60px", top: `${top + 58}px`, width: `${180 + Math.max(20, (768 * genre.seconds) / genres[0].seconds)}px`, height: "78px" });
      const slash = add(bar, "div", "fill", "", { background: colors[i], border: `7px solid ${C.ink}`, boxShadow: `8px 8px 0 ${C.ink}`, transform: "skewX(-18deg)" });
      tl.fromTo(bar, { x: -1000 }, { x: 0, duration: 0.55, ease: "power4.out" }, t);
      dots(slash, "rgba(27,20,32,.35)", { inset: 0 }, "linear-gradient(90deg, transparent 40%, #000)");
      const label = add(stage, "p", "col row tall", "", { top: `${top}px`, fontSize: "42px", lineHeight: "54px" });
      add(label, "span", "one", genre.name);
      add(label, "span", "", duration(genre.seconds), { flex: "none" });
      rise(label, t + 0.15, { y: 20, d: 0.3 });
    });
  },
});
