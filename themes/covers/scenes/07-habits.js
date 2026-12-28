// The year as a cover: twelve months across, and every day with a book uncovers its own piece.
scene({
  id: "habits", title: "Reading days", seconds: 6, show: (Y) => Y.days.some((m) => m > 0), art: (Y) => Y.topRated?.cover ?? Y.topBooks[0]?.cover,
  build({ stage, tl, at, rise, Y }) {
    const art = artOf(this), read = readDays(Y), map = canvasSvg(stage), left = 372, top = 344, w = 43, h = 25;
    ground(stage, tl, at, art);
    stage.append(map);
    svg(map, "rect", { x: left - 8, y: top - 8, width: 12 * w + 16, height: 31 * h + 16, rx: 6, fill: "#000", "fill-opacity": 0.35 });
    const clips = Array.from({ length: 12 }, (_, m) => svg(map, "clipPath", { id: `month${m}` }));
    eachDay(Y, (m, d, minutes) => svg(minutes ? clips[m] : map, "rect", { x: left + m * w + 1, y: top + d * h + 1, width: w - 2, height: h - 2, rx: 3, fill: "#fff", "fill-opacity": 0.08 }));
    clips.forEach((_, m) => {
      const month = svg(map, "g", { "clip-path": `url(#month${m})` });
      const piece = art
        ? svg(month, "image", { href: `assets/covers/${art}.jpg`, x: left, y: top, width: 12 * w, height: 31 * h, preserveAspectRatio: "xMidYMid slice" })
        : svg(month, "rect", { x: left, y: top, width: 12 * w, height: 31 * h, fill: "#B79BE0" });
      tl.fromTo(piece, { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, at + 0.4 + m * 0.12);
      svg(map, "text", { x: left + (m + 0.5) * w, y: top - 20, "text-anchor": "middle", fill: "#fff", "font-size": 30, "font-weight": 600, "font-family": "Figtree Local" }).textContent = "JFMAMJJASOND"[m];
    });
    const side = add(stage, "div", "", "", { position: "absolute", left: "120px", top: "330px", width: "228px", height: "798px", display: "flex", flexDirection: "column", justifyContent: "space-between" });
    const head = add(side, "div");
    counter(tl, add(head, "p", "thin", "", { marginLeft: "-4px" }), read, at + 0.3, 150, 228, 1.9);
    add(head, "p", "lead", read === 1 ? "day with a book" : "days with a book", { fontSize: "40px", marginTop: "10px" });
    rise(head, at + 0.2);
    habitFacts(Y).forEach(([value, name], i) => {
      const fact = add(side, "div");
      fit(add(fact, "p", "thin", value, { lineHeight: 1.05, letterSpacing: "-0.035em" }), 58, 228);
      add(fact, "p", "", name, { fontSize: "30px", fontWeight: 500 });
      rise(fact, at + 2.1 + i * 0.25, { d: 0.4 });
    });
  },
});
