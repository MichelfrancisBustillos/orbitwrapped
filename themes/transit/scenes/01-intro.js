// The year as four route bullets on one line.
scene({
  id: "intro", title: "Opening", seconds: 5,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), name = add(body, "div", "col", "", { height: "230px", display: "flex", alignItems: "flex-end" });
    fit(add(name, "p", "big", Y.name), 250);
    rise(name, at + 0.2);
    rise(add(body, "p", "col lead", "Your year in books", { top: "545px", fontSize: "60px" }), at + 0.4);
    const view = canvasSvg(body);
    run(tl, view, "M-40 1010H120L300 830H1140", C.red, at + 0.5, 1, 34);
    run(tl, view, "M-40 1060H760L980 840V-40", C.blue, at + 0.7, 1, 34);
    [...String(Y.year)].forEach((digit, i) => {
      const x = 215 + i * 192, y = 850;
      const g = svg(svg(view, "g", { transform: `translate(${x} ${y})` }), "g");
      svg(g, "circle", { r: 100, fill: C.paper });
      svg(g, "circle", { r: 90, fill: LINES[i] });
      svg(g, "text", { y: 47, "text-anchor": "middle", fill: i === 2 ? C.ink : "#fff", "font-size": 134, "font-weight": 800, "font-family": "Figtree Local" }).textContent = digit;
      pop(tl, g, at + 1 + i * 0.18, 0.45);
    });
    rise(add(body, "p", "col lead", "All stops, January to December", { top: "1130px" }), at + 1.9);
  },
});
