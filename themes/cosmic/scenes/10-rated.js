// The highest rated read.
scene({
  id: "rated", title: "Highest rated", seconds: 4, show: (Y) => Y.topRated,
  build({ stage, tl, at, rise, Y }) {
    const { cover: id, title, author, rating } = Y.topRated;
    const halo = add(stage, "div", "glow", "", { left: "4px", top: "130px", width: "1000px", height: "1000px", background: "radial-gradient(circle, rgba(255,181,71,.55) 0, transparent 64%)" });
    tl.fromTo(halo, { scale: 0.3 }, { scale: 1.1, duration: 4, ease: "power2.out" }, at);
    rise(add(stage, "p", "line lead", "Your highest rated", { top: "296px" }), at);
    tl.fromTo(cover(stage, id, 320, { position: "absolute", left: "344px", top: "390px" }), { scale: 0.5, rotation: -12, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.8, ease: "back.out(1.5)" }, at + 0.15);
    const star = "M0 -30 L8.8 -9.3 L28.5 -9.3 L13.2 5.4 L18.6 27.3 L0 15 L-18.6 27.3 L-13.2 5.4 L-28.5 -9.3 L-8.8 -9.3Z";
    const stars = canvasSvg(stage);
    for (let i = 0; i < 5; i++) {
      const place = svg(stars, "g", { transform: `translate(${504 + (i - 2) * 76} 935)` });
      const fill = Math.max(0, Math.min(1, rating - i));
      svg(place, "path", { d: star, fill: "#FFFFFF", "fill-opacity": 0.14 });
      const clip = svg(svg(place, "clipPath", { id: `star${i}` }), "rect", { x: -30, y: -32, width: 60 * fill, height: 64 });
      const lit = svg(place, "path", { d: star, fill: COLOR.sun, "clip-path": `url(#${clip.parentNode.id})` });
      tl.fromTo(lit, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: "none" }, at + 0.8 + i * 0.13);
    }
    const words = add(stage, "div", "line", "", { top: "1005px" });
    const name = add(words, "p", "", title, { fontSize: "54px", fontWeight: 700, lineHeight: 1.12, display: "-webkit-box", webkitLineClamp: 2, webkitBoxOrient: "vertical", overflow: "hidden" });
    rise([name, add(words, "p", "small dim one", author, { marginTop: "10px" })], at + 0.9, { stagger: 0.12 });
  },
});
