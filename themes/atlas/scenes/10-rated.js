// The highest rated read, mounted on the chart with its rating in stars.
scene({
  id: "rated", title: "Highest rated", seconds: 4.5, show: (Y) => Y.topRated,
  build({ stage, tl, at, rise, Y }) {
    const { cover: id, title, author, rating } = Y.topRated, map = canvasSvg(stage), x = 504, y = 696;
    headline(rise, stage, "Your highest rated", 96, at + 0.05, "mid");
    for (let i = 0; i < 48; i++) ink(tl, map, through([polar(x, y, 254, i / 48), polar(x, y, i % 2 ? 268 : 288, i / 48)]), at + 0.4 + i * 0.012, 0.3, { "stroke-width": i % 2 ? 2 : 4 });
    ink(tl, map, circle(x, y, 248), at + 0.2, 0.9);
    const img = cover(stage, id, 256, { position: "absolute", left: `${x - 128}px`, top: `${y - 192}px` });
    tl.fromTo(img, { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: "power3.out" }, at + 0.25);
    const outline = starPath(5, 40, 17);
    for (let i = 0; i < 5; i++) {
      const place = svg(svg(map, "g", { transform: `translate(${x + (i - 2) * 96} 1038)` }), "g");
      const clip = svg(place, "clipPath", { id: `star${i}` });
      svg(clip, "rect", { x: -40, y: -42, width: 80 * Math.max(0, Math.min(1, rating - i)), height: 84 });
      svg(place, "path", { d: outline, fill: C.night });
      svg(place, "path", { d: outline, fill: C.gold, "clip-path": `url(#star${i})` });
      svg(place, "path", { d: outline, stroke: C.gold, "stroke-width": 3, "stroke-linejoin": "round" });
      twinkle(tl, place, at + 0.9 + i * 0.12);
    }
    const text = add(stage, "div", "col mid", "", { top: "1092px" });
    rise([add(text, "p", "one", title, { fontSize: "60px", lineHeight: 1.15 }), add(text, "p", "small one gold", author)], at + 1.2, { stagger: 0.12, d: 0.4 });
  },
});
