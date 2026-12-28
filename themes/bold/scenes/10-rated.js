// The highest rated read, stamped down hard.
scene({
  id: "rated", title: "Highest rated", seconds: 4, ground: "#FFD21F", show: (Y) => Y.topRated,
  build({ stage, tl, at, rise, Y }) {
    paint(stage, C.lemon);
    const { cover: id, title, author, rating } = Y.topRated;
    const block = add(stage, "div", "", "", { position: "absolute", left: "0", top: "590px", width: "1080px", height: "270px", background: C.tomato });
    tl.fromTo(block, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 0.5, ease: "expo.out" }, at + 0.1);
    slam(tl, add(stage, "div", "col"), "Your highest rated", at + 0.05, { max: 100 });
    tl.fromTo(cover(stage, id, 360, { position: "absolute", left: "324px", top: "410px" }), { scale: 2.6, rotation: 22, opacity: 0 }, { scale: 1, rotation: 4, opacity: 1, duration: 0.45, ease: "power4.in" }, at + 0.2);
    const star = "M0 -30 L8.8 -9.3 L28.5 -9.3 L13.2 5.4 L18.6 27.3 L0 15 L-18.6 27.3 L-13.2 5.4 L-28.5 -9.3 L-8.8 -9.3Z";
    const stars = canvasSvg(stage);
    for (let i = 0; i < 5; i++) {
      const place = svg(svg(stars, "g", { transform: `translate(${160 + i * 92} 1035) scale(1.4)` }), "g");
      const fill = Math.max(0, Math.min(1, rating - i));
      svg(place, "path", { d: star, fill: C.ink, "fill-opacity": 0.16 });
      const clip = svg(place, "clipPath", { id: `star${i}` });
      svg(clip, "rect", { x: -30, y: -32, width: 60 * fill, height: 64 });
      svg(place, "path", { d: star, fill: C.ink, "clip-path": `url(#star${i})` });
      tl.fromTo(place, { scale: 0, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.3, ease: "back.out(3)" }, at + 0.8 + i * 0.1);
    }
    const text = add(stage, "div", "col", "", { top: "1090px" });
    rise([add(text, "p", "two", title, { fontSize: "50px", fontWeight: 900, letterSpacing: "-0.025em", lineHeight: 1.04 }), add(text, "p", "small one", author, { marginTop: "4px" })], at + 1, { stagger: 0.1, d: 0.4 });
  },
});
