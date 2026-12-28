// The highest rated read, as large as it fits.
scene({
  id: "rated", title: "Highest rated", seconds: 4.5, show: (Y) => Y.topRated, art: (Y) => Y.topRated.cover,
  build({ stage, tl, at, end, rise, Y }) {
    const { cover: id, title, author, rating } = Y.topRated;
    ground(stage, tl, at, id);
    rise(add(stage, "p", "col head", "Your highest rated", { textAlign: "center" }), at + 0.3);
    const img = cover(stage, id, 384, { position: "absolute", left: "312px", top: "414px" });
    tl.fromTo(img, { scale: 2.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: "power3.out" }, at);
    tl.to(img, { scale: 1.03, duration: end - at - 0.8, ease: "none" }, at + 0.75);
    ratingRow(canvasSvg(stage), rating, 504 - 2 * 84, 1064, 84, 40, (g, on) => svg(g, "path", { d: fiveStar(36), fill: "#fff", "fill-opacity": on ? 1 : 0.25 })).forEach((star, i) => tl.fromTo(star, { scale: 0, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.35, ease: "back.out(2.4)" }, at + 0.8 + i * 0.1));
    const text = add(stage, "div", "col", "", { top: "1122px", textAlign: "center" });
    rise([add(text, "p", "one", title, { fontSize: "58px", fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1.2 }), add(text, "p", "small one", author, { fontWeight: 400 })], at + 1, { stagger: 0.12, d: 0.4 });
  },
});
