// The top author's name as the biggest thing on the cover.
scene({
  id: "authors", title: "Top authors", seconds: 5.5, ground: "#1B1420", show: (Y) => Y.topAuthors.length > 0,
  build({ stage, tl, at, rise, Y }) {
    const strip = jacket(stage, this.ground, C.paper), art = canvasSvg(stage), [top, ...rest] = Y.topAuthors;
    // A street lamp that keeps the name in its light.
    const light = svg(art, "path", { d: "M930 250L-420 1920H1080V250Z", fill: C.red });
    tl.fromTo(light, { opacity: 0 }, { keyframes: { opacity: [0, 1, 0.2, 1, 1] }, duration: 0.6, ease: "none" }, at + 0.1);
    dots(stage, C.ink, { left: 0, top: "700px", width: "1080px", height: "1220px" }, "linear-gradient(transparent, #000)");
    svg(canvasSvg(stage), "path", { d: "M1010 1920V300Q1010 250 960 250H880L862 300H998", stroke: C.paper, "stroke-width": 16, "stroke-linejoin": "round" });
    strip();
    const col = add(stage, "div", "col");
    rise(add(col, "p", "lead", `${authorLead(top)}…`), at + 0.3);
    const parts = top.name.split(" "), last = parts.pop(), names = [parts.join(" "), last].filter(Boolean);
    shouts(tl, col, names, at + 0.6, 0.25, { max: 170, color: C.yellow });
    rise(add(col, "p", "lead", authorTotal(top), { marginTop: "8px" }), at + 1.1);
    top.covers.slice(0, 4).forEach((id, i) => tl.fromTo(cover(stage, id, 140, { position: "absolute", left: `${120 + i * 186}px`, top: "812px" }), { y: 500, rotation: 30, opacity: 0 }, { y: 0, rotation: [-4, 3, -2, 5][i], opacity: 1, duration: 0.45, ease: "back.out(1.3)" }, at + 1.2 + i * 0.1));
    const list = add(stage, "div", "col", "", { top: "1046px" });
    rest.slice(0, 4).forEach((author, i) => {
      const line = add(list, "p", "small row", "", { lineHeight: "50px", borderTop: i ? `3px solid ${C.paper}55` : "" });
      add(line, "span", "one", author.name);
      add(line, "span", "", duration(author.seconds), { flex: "none", color: C.yellow });
      rise(line, at + 1.7 + i * 0.13, { y: 18, d: 0.35 });
    });
  },
});
