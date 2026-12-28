// A rocket for the number of books.
scene({
  id: "count", title: "Books finished", seconds: 5, ground: "#1A8A86", show: (Y) => Y.booksFinished > 0,
  build({ stage, tl, at, end, rise, Y }) {
    const strip = jacket(stage, this.ground, C.paper), art = canvasSvg(stage), rand = seeded(Y.booksFinished);
    for (let i = 0; i < 40; i++) svg(art, "path", { d: fiveStar(6 + rand() * 9), transform: `translate(${rand() * 1080} ${230 + rand() * 1500})`, fill: C.paper, "fill-opacity": 0.35 });
    const planet = svg(art, "g");
    svg(planet, "circle", { cx: 200, cy: 1800, r: 430, fill: C.orange, stroke: C.ink, "stroke-width": 8 });
    svg(planet, "ellipse", { cx: 200, cy: 1700, rx: 620, ry: 90, stroke: C.yellow, "stroke-width": 34, transform: "rotate(-14 200 1700)" });
    dots(stage, C.ink, { left: 0, top: "1250px", width: "1080px", height: "670px" }, "linear-gradient(200deg, transparent 20%, #000 110%)");
    const ship = rocket(canvasSvg(stage), C.red, 1.9);
    tl.fromTo(ship, { x: 1000, y: 1950, rotation: 24, svgOrigin: "0 0" }, { x: 780, y: 1190, rotation: 24, duration: 1.1, ease: "power3.out" }, at + 0.1);
    tl.to(ship, { x: 830, y: 1080, duration: end - at - 1.2, ease: "none" }, at + 1.2);
    strip();
    const col = add(stage, "div", "col"), tilt = add(col, "div", "", "", { transformOrigin: "0% 50%", marginLeft: "24px" });
    const number = add(tilt, "p", "tall", "", { color: C.yellow });
    counter(tl, number, Y.booksFinished, at + 0.2, 480, 730, 1.3);
    number.style.lineHeight = 1.15;
    number.style.textShadow = `16px 16px 0 ${C.ink}`;
    tilt.style.transform = "rotate(-2.5deg) skewX(-6deg)";
    shout(tl, col, Y.booksFinished === 1 ? "Book finished!" : "Books finished!", at + 0.8, { cls: "loud", max: 150, color: C.paper });
    if (Y.pages) rise(add(col, "p", "lead", plural(Y.pages, "page"), { fontSize: "54px", marginTop: "26px" }), at + 1.3);
  },
});
