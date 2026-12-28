// The highest rated read on a brass stand, under the lamp.
scene({
  id: "rated", title: "Highest rated", seconds: 4.5, show: (Y) => Y.topRated,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), { cover: id, title, author, rating } = Y.topRated, col = add(body, "div", "col", "", { textAlign: "center", top: "284px" }), view = canvasSvg(body);
    rise(add(col, "p", "lead", "Your highest rated"), at + 0.2);
    rise(add(col, "p", "serif two", title, { fontSize: "78px", marginTop: "8px", paddingBottom: "8px", textWrap: "balance" }), at + 0.4);
    rise(add(col, "p", "small one", author), at + 0.55);
    const stars = 284 + col.offsetHeight + 56, room = BOARD - 34 - stars - 66, w = Math.min(360, room / 1.5);
    ratingRow(view, rating, 504 - 2 * 92, stars, 92, 50, (g, on) => svg(g, "path", { d: fiveStar(40), fill: on ? C.brass : "#0D2A21", stroke: C.brass, "stroke-width": 4, "stroke-linejoin": "round" })).forEach((star, i) => tl.fromTo(star, { scale: 0, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.3, ease: "back.out(2)" }, at + 1 + i * 0.12));
    drop(tl, cover(body, id, w, { position: "absolute", left: `${504 - w / 2}px`, top: `${BOARD - 30 - w * 1.5}px` }), at + 0.6);
    const stand = canvasSvg(body);
    svg(stand, "path", { d: `M${504 - w * 0.36} ${BOARD - 70}V${BOARD - 26}H${504 + w * 0.36}V${BOARD - 70}M${504 - w * 0.24} ${BOARD - 26}L${504 - w * 0.36} ${BOARD}M${504 + w * 0.24} ${BOARD - 26}L${504 + w * 0.36} ${BOARD}`, stroke: C.brass, "stroke-width": 12, "stroke-linecap": "round", "stroke-linejoin": "round" });
    const rand = seeded(31), side = (504 - w / 2) - 60;
    if (side > 180) for (const x of [60, 1020 - side + 80]) books(view, x, x + side - 100, BOARD, 330, 46, rand);
  },
});
