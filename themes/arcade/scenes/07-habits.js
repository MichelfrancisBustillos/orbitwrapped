// A wall of bricks: a row for each month and a brick for every day with a book.
scene({
  id: "habits", title: "Reading days", seconds: 6, show: (Y) => Y.days.some((m) => m > 0),
  build({ stage, tl, at, end, Y }) {
    const read = readDays(Y), max = Math.max(...Y.days), top = add(stage, "div", "col", "", { display: "flex", alignItems: "center", gap: "32px" }), number = add(top, "p", "", "", { color: C.yellow, lineHeight: 1.2 });
    counter(tl, number, read, at + 0.2, 128, 400, 1.6);
    number.style.textShadow = `9px 9px 0 ${C.pink}`;
    add(top, "p", "head", read === 1 ? "day with a book" : "days with a book", { width: "360px" });
    show(tl, top, at + 0.1);
    const view = canvasSvg(stage), w = 23.4, h = 43, y = 482, months = Array.from({ length: 12 }, () => []);
    view.setAttribute("shape-rendering", "crispEdges");
    eachDay(Y, (m, d, minutes) => {
      const box = { x: 164 + d * w, y: y + m * h, width: w - 4, height: h - 7 };
      svg(view, "rect", { ...box, fill: "#1A1A30" });
      if (minutes) months[m].push(svg(view, "rect", { ...box, fill: minutes === max ? C.white : NEON[m % 6], "fill-opacity": 0.5 + 0.5 * Math.sqrt(minutes / max) }));
    });
    months.forEach((row, m) => {
      add(stage, "p", "", "JFMAMJJASOND"[m], { position: "absolute", left: "120px", top: `${y + m * h}px`, fontSize: "26px", lineHeight: "38px", color: NEON[m % 6] });
      if (row.length) tl.fromTo(row, { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: 0.5 / row.length }, at + 0.4 + m * 0.12);
    });
    habitFacts(Y).forEach(([value, name], i) => {
      const line = add(stage, "p", "col row", "", { top: `${1036 + i * 66}px`, fontSize: "28px", lineHeight: "56px" });
      add(line, "span", "", name);
      add(line, "span", "", value, { color: C.yellow });
      show(tl, line, at + 2.2 + i * 0.3);
    });
  },
});
