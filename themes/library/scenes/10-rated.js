// The highest rated read, clipped to its card.
scene({
  id: "rated", title: "Highest rated", seconds: 4.5, show: (Y) => Y.topRated,
  build({ stage, tl, at, rise, Y }) {
    const body = card(stage, tl, at, C.blue), { cover: id, title, author, rating } = Y.topRated;
    add(body, "p", "col head", "Your highest rated", { top: "284px" });
    rule(body, 396, C.red);
    rule(body, 404, C.red);
    const held = add(body, "div", "", "", { position: "absolute", left: "346px", top: "446px" });
    cover(held, id, 316);
    const clip = svg(svg(held, "svg", { width: 70, height: 170, viewBox: "0 0 70 170", fill: "none", style: "position:absolute;left:40px;top:-38px" }), "path", { d: "M52 44V120A20 20 0 0 1 12 120V34A14 14 0 0 1 40 34V112", stroke: "#5E6675", "stroke-width": 7, "stroke-linecap": "round" });
    tl.fromTo(held, { rotation: 14, y: -260, opacity: 0 }, { rotation: 3, y: 0, opacity: 1, duration: 0.6, ease: "power3.out" }, at + 0.5);
    tl.fromTo(clip, { y: -70, opacity: 0 }, { y: 0, opacity: 1, duration: 0.25, ease: "power2.in" }, at + 1);
    ratingRow(canvasSvg(body), rating, 504 - 2 * 104, 1010, 104, 50, (g, on) => svg(g, "path", { d: fiveStar(44), fill: on ? C.red : "none", stroke: C.red, "stroke-width": 4, "stroke-linejoin": "round" })).forEach((star, i) => tl.fromTo(star, { scale: 1.8, opacity: 0, transformOrigin: "50% 50%" }, { scale: 1, opacity: 1, duration: 0.16, ease: "power3.in" }, at + 1.2 + i * 0.13));
    const text = add(body, "div", "col", "", { top: "1082px", textAlign: "center" });
    rise([add(text, "p", "one typed", title, { fontSize: "58px", lineHeight: 1.25 }), add(text, "p", "small one", author)], at + 1.3, { stagger: 0.12, d: 0.4 });
  },
});
