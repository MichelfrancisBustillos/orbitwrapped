// The year as a date slip: one ink mark for each day with a book, darker for more minutes.
scene({
  id: "habits", title: "Reading days", seconds: 6, show: (Y) => Y.days.some((m) => m > 0),
  build({ stage, tl, at, rise, Y }) {
    const body = card(stage, tl, at, C.blue), read = readDays(Y), top = add(body, "div", "col", "", { top: "280px", display: "flex", alignItems: "flex-end", gap: "28px" });
    counter(tl, add(top, "p", "title", ""), read, at + 0.4, 250, 460, 1.8);
    const label = add(top, "p", "lead", read === 1 ? "day with" : "days with", { fontSize: "62px", lineHeight: 1, paddingBottom: "18px" });
    add(label, "span", "", "a book", { display: "block" });
    rise(label, at + 0.6);
    const map = canvasSvg(body), max = Math.max(...Y.days), rand = seeded(read);
    const rows = Array.from({ length: 12 }, (_, m) => {
      const row = svg(map, "g");
      svg(row, "path", { d: `M120 ${594 + m * 42}H888`, stroke: C.rule, "stroke-width": 2 });
      svg(row, "text", { x: 120, y: 584 + m * 42, fill: C.ink, "font-size": 34, "font-weight": 700, "font-family": "EB Garamond Local" }).textContent = "JFMAMJJASOND"[m];
      tl.fromTo(row, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "none" }, at + 0.7 + m * 0.12);
      return row;
    });
    eachDay(Y, (m, d, minutes) => {
      if (!minutes) return;
      svg(rows[m], "rect", { x: -9, y: -13, width: 18, height: 26, rx: 2, transform: `translate(${174 + d * 23.4} ${574 + m * 42}) rotate(${(rand() - 0.5) * 16})`, fill: minutes === max ? C.red : C.ink, "fill-opacity": minutes === max ? 1 : 0.35 + 0.6 * Math.sqrt(minutes / max) });
    });
    const row = add(body, "div", "col row", "", { top: "1108px" });
    habitFacts(Y).forEach(([value, name], i) => {
      const fact = add(row, "div");
      add(fact, "p", "red", value, { fontSize: "64px", lineHeight: 1.05 });
      add(fact, "p", "", name, { fontSize: "36px" });
      rise(fact, at + 2.2 + i * 0.25, { d: 0.4 });
    });
  },
});
