// Genres as orbits: the further round, the more time.
scene({
  id: "genres", title: "Genres", seconds: 5, show: (Y) => Y.topGenres.length > 1,
  build({ stage, tl, at, rise, Y }) {
    rise(add(stage, "p", "display", "Where your reading traveled", { position: "absolute", left: "120px", top: "290px", width: "640px", fontSize: "60px" }), at);
    const rings = canvasSvg(stage), cx = 504, cy = 812, colors = [COLOR.sun, COLOR.tide, COLOR.ember, COLOR.bone, "#7D9AA6"];
    const max = Y.topGenres[0].seconds;
    Y.topGenres.slice(0, 5).forEach((genre, i) => {
      const r = 330 - i * 58, t = at + 0.35 + i * 0.13;
      const circle = (attrs) => svg(rings, "circle", { cx, cy, r, "stroke-width": 34, pathLength: 100, transform: `rotate(-90 ${cx} ${cy})`, ...attrs });
      circle({ stroke: "#FFFFFF", "stroke-opacity": 0.07, "stroke-dasharray": "75 25" });
      const length = Math.max(2, (75 * genre.seconds) / max);
      const arc = circle({ stroke: colors[i], "stroke-dasharray": "0 100" });
      tl.fromTo(arc, { attr: { "stroke-dasharray": "0 100" } }, { attr: { "stroke-dasharray": `${length} ${100 - length}` }, duration: 1.5, ease: "power3.out" }, t);
      const label = add(stage, "p", "", "", { position: "absolute", right: `${1080 - cx + 20}px`, top: `${cy - r - 21}px`, width: "364px", display: "flex", justifyContent: "flex-end", gap: "12px", fontSize: "32px", fontWeight: 700, lineHeight: "42px" });
      add(label, "span", "one", genre.name);
      add(label, "span", "dim", `${genre.seconds >= 3600 ? num(genre.seconds / 3600) + " h" : num(Math.max(1, genre.seconds / 60)) + " m"}`, { flex: "none" });
      tl.fromTo(label, { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: 0.45, ease: "power2.out" }, t);
    });
    rise(add(stage, "p", "line small", `${Y.topGenres[0].name} took ${Math.round((100 * max) / Y.seconds)}% of your time.`, { top: "1182px" }), at + 1.8);
  },
});
