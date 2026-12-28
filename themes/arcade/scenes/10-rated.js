// The highest rated read as the prize.
scene({
  id: "rated", title: "Highest rated", seconds: 4.5, show: (Y) => Y.topRated,
  build({ stage, tl, at, end, Y }) {
    const { cover: id, title: name, author, rating } = Y.topRated, view = canvasSvg(stage), rand = seeded(17);
    show(tl, add(stage, "p", "col head", "Your highest rated", { textAlign: "center" }), at + 0.2);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 2 * Math.PI, r = 330 + rand() * 90, spark = svg(view, "rect", { x: 504 + r * 0.95 * Math.sin(a) - 8, y: 620 - r * 0.72 * Math.cos(a) - 8, width: 16, height: 16, fill: NEON[i % 6] });
      show(tl, spark, at + 0.6);
      blink(tl, spark, at + 0.7 + rand() * 0.8, end, 0.8);
    }
    tl.fromTo(cover(stage, id, 330, { position: "absolute", left: "339px", top: "382px" }), { y: -1000 }, { y: 0, duration: 0.6, ease: jump(10) }, at + 0.3);
    ratingRow(view, rating, 504 - 2 * 116, 958, 116, 60, (g, on) => sprite(g, STAR, 9, on ? C.yellow : C.dim, -49.5, -49.5)).forEach((star, i) => show(tl, star, at + 1.1 + i * 0.18));
    const text = add(stage, "div", "col", "", { top: "1040px", textAlign: "center" });
    add(text, "p", "two", name, { fontSize: "40px", lineHeight: 1.4, color: C.yellow, textWrap: "balance" });
    add(text, "p", "small one", author, { marginTop: "14px" });
    show(tl, text, at + 0.9);
  },
});
