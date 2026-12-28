// The highest rated read as the poster at its stop.
scene({
  id: "rated", title: "Highest rated", seconds: 4.5, show: (Y) => Y.topRated,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), { cover: id, title, author, rating } = Y.topRated, view = canvasSvg(body);
    sign(body, "Your highest rated");
    run(tl, view, "M-40 1036H1120", C.yellow, at + 0.4, 0.9, 34);
    run(tl, view, "M-40 600H1120", C.blue, at + 0.3, 0.9, 34);
    tl.fromTo(cover(body, id, 340, { position: "absolute", left: "334px", top: "444px", outlineWidth: "14px" }), { y: 90, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "power3.out" }, at + 0.4);
    ratingRow(view, rating, 504 - 2 * 124, 1036, 124, 60, (g, on) => {
      if (!on) svg(g, "circle", { r: 48, fill: "#fff", stroke: C.ink, "stroke-width": 11 });
      svg(g, "path", { d: fiveStar(33), fill: on ? C.ink : "#D5D8D2" });
    }).forEach((star, i) => pop(tl, star, at + 0.9 + i * 0.12));
    const text = add(body, "div", "col", "", { top: "1116px", textAlign: "center" });
    rise([add(text, "p", "one", title, { fontSize: "56px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.2 }), add(text, "p", "small one", author, { fontWeight: 500 })], at + 1.2, { stagger: 0.12, d: 0.4 });
  },
});
