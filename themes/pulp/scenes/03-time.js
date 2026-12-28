// A thriller about a clock: its face is split into reading and listening.
scene({
  id: "time", title: "Time spent", seconds: 5, ground: "#D7301F", show: (Y) => Y.seconds > 0,
  build({ stage, tl, at, end, rise, Y }) {
    const strip = jacket(stage, this.ground, C.paper), back = canvasSvg(stage), parts = timeParts(Y), x = 700, y = 1540, r = 440;
    spin(tl, burst(back, x, y, "#B3200F", 22), at, end - at, 8);
    const sum = parts.reduce((n, p) => n + p[1], 0), colors = { Reading: C.paper, Listening: C.yellow }, clock = svg(svg(back, "g", { transform: `translate(${x} ${y})` }), "g");
    svg(clock, "circle", { r: r + 34, fill: C.ink });
    svg(clock, "circle", { r, fill: colors[parts[0]?.[0]] ?? C.paper });
    if (parts.length > 1) {
      const a = (parts[1][1] / sum) * 2 * Math.PI;
      svg(clock, "path", { d: `M0 0V${-r}A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 0 ${-r * Math.sin(a)} ${-r * Math.cos(a)}Z`, fill: colors.Listening });
    }
    for (let i = 0; i < 12; i++) svg(clock, "rect", { x: -9, y: -r + 18, width: 18, height: i % 3 ? 42 : 78, fill: C.ink, transform: `rotate(${i * 30})` });
    const hand = (w, h, turns) => tl.fromTo(svg(clock, "path", { d: `M${-w} 40L0 ${-h}L${w} 40Z`, fill: C.ink }), { rotation: 0, svgOrigin: "0 0" }, { rotation: 360 * turns, duration: end - at, ease: "none" }, at);
    hand(24, 250, 0.4);
    hand(17, 370, 3);
    svg(clock, "circle", { r: 34, fill: C.ink });
    tl.fromTo(clock, { y: 900 }, { y: 0, duration: 0.7, ease: "power3.out" }, at);
    strip();
    const [value, unit] = duration(Y.seconds).split(" "), col = add(stage, "div", "col");
    shout(tl, col, value, at + 0.2, { max: 340, color: C.yellow });
    shout(tl, col, `${unit}!`, at + 0.5, { cls: "loud", max: 170, color: C.paper, style: { marginTop: "-14px" } });
    parts.forEach(([label, seconds], i) => {
      const row = add(col, "p", "lead", "", { display: "flex", alignItems: "center", gap: "18px", marginTop: i ? "6px" : "26px" });
      add(row, "span", "", "", { width: "34px", height: "34px", background: colors[label], border: `5px solid ${C.ink}` });
      add(row, "span", "", `${label}: ${duration(seconds)}`);
      rise(row, at + 1.1 + i * 0.15, { y: 20, d: 0.35 });
    });
    timeNotes(Y).forEach((text, i) => rise(add(col, "p", "small one", text, { marginTop: i ? 0 : "14px" }), at + 1.5 + i * 0.15, { y: 20, d: 0.35 }));
  },
});
