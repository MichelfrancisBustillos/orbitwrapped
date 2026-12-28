// Twelve buildings, one for each month, with a lit window for every day with a book.
scene({
  id: "habits", title: "Reading days", seconds: 6, ground: "#F0781E", show: (Y) => Y.days.some((m) => m > 0),
  build({ stage, tl, at, rise, Y }) {
    const strip = jacket(stage, this.ground), read = readDays(Y), sun = canvasSvg(stage);
    svg(sun, "circle", { cx: 760, cy: 620, r: 270, fill: C.yellow });
    dots(stage, C.red, { left: 0, top: "196px", width: "1080px", height: "1000px" }, "linear-gradient(#000, transparent 70%)");
    const town = canvasSvg(stage), max = Math.max(...Y.days), rand = seeded(read), width = 66, base = 1090;
    svg(town, "rect", { x: 0, y: base - 4, width: 1080, height: 900, fill: C.ink });
    const houses = Array.from({ length: 12 }, (_, m) => {
      const g = svg(town, "g"), x = 104 + m * width, roof = 640 - rand() * 60;
      svg(g, "path", { d: `M${x} ${base}V${roof}H${x + 18}V${roof - (m % 3 ? 0 : 46)}H${x + 46}V${roof}H${x + width - 3}V${base}Z`, fill: C.ink });
      svg(g, "text", { x: x + 31, y: base + 34, "text-anchor": "middle", fill: C.paper, "font-size": 36, "font-family": "Anton Local" }).textContent = "JFMAMJJASOND"[m];
      tl.fromTo(g, { y: 500 }, { y: 0, duration: 0.45, ease: "power3.out" }, at + 0.15 + m * 0.05);
      return { x, lights: svg(g, "g") };
    });
    eachDay(Y, (m, d, minutes) => svg(minutes ? houses[m].lights : town, "rect", { x: houses[m].x + 8 + (d % 3) * 17, y: 662 + Math.floor(d / 3) * 38, width: 12, height: 24, fill: !minutes ? "#3A2E42" : minutes === max ? C.red : C.yellow, "fill-opacity": minutes ? 0.55 + 0.45 * Math.sqrt(minutes / max) : 1, class: minutes ? "" : "unlit" }));
    const unlit = town.querySelectorAll(".unlit");
    if (unlit.length) tl.fromTo(unlit, { opacity: 0 }, { opacity: 1, duration: 0.2 }, at + 0.85);
    houses.forEach(({ lights }, m) => tl.fromTo(lights, { opacity: 0 }, { keyframes: { opacity: [0, 1, 0.3, 1] }, duration: 0.3, ease: "none" }, at + 0.9 + m * 0.1));
    strip();
    const col = add(stage, "div", "col", "", { top: "276px", display: "flex", alignItems: "center", gap: "30px" }), number = add(col, "p", "tall", "", { color: C.paper });
    counter(tl, number, read, at + 0.2, 220, 420, 1.6);
    number.style.textShadow = `9px 9px 0 ${C.ink}`;
    const label = add(col, "div");
    [read === 1 ? "Day with" : "Days with", "a book!"].forEach((text) => add(label, "p", "loud", text, { fontSize: "82px", lineHeight: 1 }));
    rise(label, at + 0.4);
    const row = add(stage, "div", "col row", "", { top: "1140px", color: C.paper });
    habitFacts(Y).forEach(([value, name], i) => {
      const fact = add(row, "div");
      add(fact, "p", "tall", value, { fontSize: "50px", color: C.yellow, lineHeight: 1.2 });
      add(fact, "p", "", name, { fontSize: "30px", fontWeight: 700 });
      rise(fact, at + 2.2 + i * 0.25, { d: 0.4 });
    });
  },
});
