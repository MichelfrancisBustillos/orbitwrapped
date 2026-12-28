// The first cover: a city at night under a red moon.
scene({
  id: "intro", title: "Opening", seconds: 5, ground: "#223E8C",
  build({ stage, tl, at, end, rise, Y }) {
    const strip = jacket(stage, this.ground, C.paper), art = canvasSvg(stage);
    const moon = svg(art, "circle", { cx: 640, cy: 1180, r: 440, fill: C.red });
    tl.fromTo(moon, { y: 420 }, { y: 0, duration: end - at, ease: "power1.out" }, at);
    dots(stage, C.ink, { left: 0, top: "1000px", width: "1080px", height: "920px" }, "linear-gradient(transparent, #000)");
    const town = canvasSvg(stage);
    city(town, 1930, "#16275A", 5, 560);
    city(town, 1930, C.ink, 11, 400, C.yellow);
    strip();
    const col = add(stage, "div", "col");
    shout(tl, col, Y.name, at + 0.2, { cls: "loud", max: 170, color: C.yellow });
    shout(tl, col, String(Y.year), at + 0.6, { max: 470, width: 730, color: C.paper, shadow: C.red, style: { marginTop: "-6px" } });
    ["One reader. One year.", "The whole story!"].forEach((text, i) => rise(add(col, "p", "loud", text, { fontSize: "72px", marginTop: i ? 0 : "20px" }), at + 1.4 + i * 0.35));
  },
});
