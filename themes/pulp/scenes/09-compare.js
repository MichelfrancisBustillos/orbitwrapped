// Last year, this year and the goal as three rockets in a race.
scene({
  id: "compare", title: "Last year and goal", seconds: 5, ground: "#223E8C", show: (Y) => Y.previous || Y.goal,
  build({ stage, tl, at, rise, Y }) {
    const strip = jacket(stage, this.ground, C.paper), { head, note, bars } = comparison(Y), art = canvasSvg(stage), rand = seeded(9);
    for (let i = 0; i < 46; i++) svg(art, "path", { d: fiveStar(5 + rand() * 8), transform: `translate(${rand() * 1080} ${220 + rand() * 1300})`, fill: C.paper, "fill-opacity": 0.4 });
    const max = Math.max(...bars.map((b) => b.value), 1), width = 768 / bars.length, base = 1172, colors = { before: C.teal, now: C.red, goal: C.orange }, sky = canvasSvg(stage);
    bars.forEach(({ kind, label, value }, i) => {
      const x = 120 + width * (i + 0.5), rise2 = (250 * value) / max, nose = base - 150 - rise2, t = at + 0.5 + i * 0.2, place = { position: "absolute", left: `${x - width / 2}px`, width: `${width}px`, textAlign: "center" };
      // Rocket and trail climb together, from below the ground.
      const flight = svg(sky, "g");
      svg(flight, "path", { d: `M${x - 22} ${nose + 150}L${x - 48} 1920H${x + 48}L${x + 22} ${nose + 150}Z`, fill: C.yellow, stroke: C.ink, "stroke-width": 7 });
      const ship = svg(flight, "g", { transform: `translate(${x} ${nose})` });
      rocket(ship, colors[kind], 0.72);
      tl.fromTo(flight, { y: rise2 + 420 }, { y: 0, duration: 1.1, ease: "power3.out" }, t);
      const count = add(stage, "div", "", "", { ...place, top: `${nose - 124}px`, zIndex: 2 });
      fit(add(count, "p", "tall", num(value), { color: kind === "now" ? C.yellow : C.paper }), 92, width - 20);
      rise(count, t + 0.8, { d: 0.35 });
      rise(add(stage, "p", "tall", label, { ...place, top: `${base + 8}px`, fontSize: "46px", zIndex: 2 }), t, { y: 20, d: 0.35 });
    });
    svg(canvasSvg(stage), "path", { d: `M0 ${base}Q540 ${base - 24} 1080 ${base}V1920H0Z`, fill: C.ink });
    dots(stage, C.blue, { left: 0, top: "1300px", width: "1080px", height: "620px" }, "linear-gradient(transparent, #000)");
    strip();
    const col = add(stage, "div", "col", "", { top: "298px" });
    shout(tl, col, `${head}${/^Your goal$/.test(head) ? "" : "!"}`, at + 0.1, { cls: "loud", max: 130, color: C.yellow });
    if (note) rise(add(col, "p", "lead", note, { marginTop: "18px" }), at + 1.5);
  },
});
