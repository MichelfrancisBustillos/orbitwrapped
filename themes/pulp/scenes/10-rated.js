// The highest rated read in a blaze of rays.
scene({
  id: "rated", title: "Highest rated", seconds: 4.5, ground: "#D7301F", show: (Y) => Y.topRated,
  build({ stage, tl, at, end, rise, Y }) {
    const strip = jacket(stage, this.ground, C.paper), { cover: id, title, author, rating } = Y.topRated;
    spin(tl, burst(canvasSvg(stage), 504, 700, C.orange, 16), at, end - at, 14);
    dots(stage, C.yellow, { left: "-60px", top: "150px", width: "1130px", height: "1110px" }, "radial-gradient(circle at 50% 50%, #000 20%, transparent 64%)");
    strip();
    shout(tl, add(stage, "div", "col", "", { top: "292px" }), "Your highest rated!", at + 0.1, { cls: "loud", max: 130, color: C.yellow });
    tl.fromTo(cover(stage, id, 336, { position: "absolute", left: "336px", top: "428px" }), { scale: 3, rotation: 24, opacity: 0 }, { scale: 1, rotation: 3, opacity: 1, duration: 0.35, ease: "power4.in" }, at + 0.35);
    ratingRow(canvasSvg(stage), rating, 504 - 2 * 112, 1026, 112, 62, (g, on) => svg(g, "path", { d: fiveStar(54), fill: on ? C.yellow : C.ink, stroke: C.ink, "stroke-width": on ? 0 : 10, "stroke-linejoin": "round" })).forEach((star, i) => tl.fromTo(star, { scale: 0, rotation: -90, transformOrigin: "50% 50%" }, { scale: 1, rotation: 0, duration: 0.3, ease: "back.out(2.4)" }, at + 0.9 + i * 0.1));
    const text = add(stage, "div", "", "", { position: "absolute", left: "0", top: "1104px", width: "1080px", height: "150px", padding: "10px 192px 0 120px", background: C.ink, textAlign: "center" });
    add(text, "p", "tall one", title, { fontSize: "58px", lineHeight: 1.3 });
    add(text, "p", "small one", author, { color: C.yellow });
    tl.fromTo(text, { x: 1080 }, { x: 0, duration: 0.4, ease: "power4.out" }, at + 1);
  },
});
