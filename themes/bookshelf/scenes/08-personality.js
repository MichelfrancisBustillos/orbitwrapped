// The reading type as the gilded front of a large book.
scene({
  id: "personality", title: "Reading type", seconds: 5.5, show: (Y) => Y.personality,
  build({ stage, tl, at, end, rise, Y }) {
    const body = arrive(stage, tl, at), { name, evidence, hue } = Y.personality, height = 850;
    rise(add(body, "p", "col head", "Your reading type", { top: "284px" }), at + 0.2);
    const book = add(body, "div", "", "", { position: "absolute", left: "150px", top: `${BOARD - height}px`, width: "708px", height: `${height}px`, borderRadius: "6px 18px 18px 6px", background: `linear-gradient(90deg, rgba(0,0,0,.35), rgba(255,255,255,.14) 5%, rgba(0,0,0,.25) 8%, transparent 11%), radial-gradient(circle at 60% 20%, rgba(255,255,255,.16), transparent 60%), ${HUE[hue]}`, boxShadow: "18px 6px 34px rgba(0,0,0,.45)", color: C.brass, textAlign: "center" });
    const frame = svg(book, "svg", { width: 708, height, viewBox: `0 0 708 ${height}`, fill: "none", stroke: C.brass, style: "position:absolute;left:0;top:0" });
    svg(frame, "rect", { x: 84, y: 30, width: 594, height: height - 60, "stroke-width": 7 });
    svg(frame, "rect", { x: 100, y: 46, width: 562, height: height - 92, "stroke-width": 2.5 });
    for (const [x, y] of [[100, 46], [662, 46], [100, height - 46], [662, height - 46]]) svg(frame, "circle", { cx: x, cy: y, r: 26, fill: HUE[hue], "stroke-width": 5 });
    // A small gilded sun, turning slowly.
    const mark = svg(svg(frame, "g", { transform: "translate(381 170)" }), "g", { "stroke-width": 5 });
    for (let i = 0; i < 16; i++) svg(mark, "path", { d: `M0 -44V${i % 2 ? -64 : -82}`, transform: `rotate(${i * 22.5})` });
    svg(mark, "circle", { r: 30 });
    tl.fromTo(mark, { rotation: 0, svgOrigin: "0 0" }, { rotation: 45, duration: end - at, ease: "none" }, at);
    const text = add(book, "div", "", "", { position: "absolute", left: "124px", top: "270px", width: "514px", height: `${height - 340}px`, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: "34px" });
    const lines = add(text, "div"), words = name.split(" ").map((word) => add(lines, "p", "serif", word));
    fitAll(words, 150, 500).forEach((el, i) => {
      el.style.display = "block";
      rise(el, at + 1 + i * 0.2);
    });
    rise(add(text, "p", "lead", evidence, { textWrap: "balance", color: C.cream }), at + 1.5);
    tl.fromTo(book, { rotationY: 70, opacity: 0, transformOrigin: "0% 50%", transformPerspective: 2200 }, { rotationY: 0, opacity: 1, duration: 0.7, ease: "power3.out" }, at + 0.35);
  },
});
