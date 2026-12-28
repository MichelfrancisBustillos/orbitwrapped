// The year, four digits thrown in from four sides.
scene({
  id: "intro", title: "Opening", seconds: 4.5, ground: "#2B3BF0",
  build({ stage, tl, at, Y }) {
    paint(stage, C.blue, C.paper);
    const col = add(stage, "div", "col");
    slam(tl, col, `${Y.name}, your year in books`, at + 0.9, { cls: "lead", max: 64 });
    const from = [{ x: -900 }, { y: -1300 }, { y: 1300 }, { x: 900 }];
    const colors = [C.lemon, C.pink, C.tomato, C.teal];
    [...String(Y.year)].forEach((digit, i) => {
      const el = add(stage, "p", "huge", digit, { position: "absolute", left: `${i % 2 ? 505 : 105}px`, top: `${i < 2 ? 395 : 830}px`, width: "400px", textAlign: "center", fontSize: "600px", lineHeight: "430px" });
      tl.fromTo(el, { x: 0, y: 0, ...from[i] }, { x: 0, y: 0, duration: 0.6, ease: "expo.out" }, at + 0.05 + i * 0.14);
      // One digit at a time jumps and changes color.
      [0, 1].forEach((lap) => {
        const t = at + 1.6 + lap * 1.2 + i * 0.3;
        tl.set(el, { color: colors[(i + lap) % 4] }, t);
        tl.fromTo(el, { scale: 1.16 }, { scale: 1, duration: 0.3, ease: "power3.out", immediateRender: false }, t);
      });
    });
  },
});
