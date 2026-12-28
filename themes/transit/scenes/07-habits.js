// Twelve lines, one for each month, with a stop on every day with a book.
scene({
  id: "habits", title: "Reading days", seconds: 6, show: (Y) => Y.days.some((m) => m > 0),
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), read = readDays(Y), top = add(body, "div", "col", "", { display: "flex", alignItems: "flex-end", gap: "28px" });
    counter(tl, add(top, "p", "big", ""), read, at + 0.2, 230, 480, 1.8);
    const label = add(top, "p", "big", read === 1 ? "day with" : "days with", { fontSize: "62px", lineHeight: 1, paddingBottom: "6px" });
    add(label, "span", "", "a book", { display: "block" });
    rise(label, at + 0.4);
    const view = canvasSvg(body), max = Math.max(...Y.days), left = 186, step = 23.2, y = (m) => 562 + m * 45;
    const months = Array.from({ length: 12 }, (_, m) => {
      const color = LINES[Math.floor(m / 3)], length = new Date(Date.UTC(Y.year, m + 1, 0)).getUTCDate(), t = at + 0.5 + m * 0.1;
      run(tl, view, `M${left} ${y(m)}H${left + (length - 1) * step}`, color, t, 0.7, 12);
      svg(view, "text", { x: 120, y: y(m) + 12, fill: C.ink, "font-size": 34, "font-weight": 800, "font-family": "Figtree Local" }).textContent = "JFMAMJJASOND"[m];
      const stops = svg(view, "g");
      tl.fromTo(stops, { opacity: 0 }, { opacity: 1, duration: 0.25 }, t + 0.45);
      return stops;
    });
    eachDay(Y, (m, d, minutes) => minutes && svg(months[m], "circle", { cx: left + d * step, cy: y(m), r: 4 + 5.5 * Math.sqrt(minutes / max), fill: minutes === max ? C.ink : "#fff", stroke: C.ink, "stroke-width": 3.5 }));
    const row = add(body, "div", "col row", "", { top: "1118px" });
    habitFacts(Y).forEach(([value, name], i) => {
      const fact = add(row, "div");
      add(fact, "p", "", value, { fontSize: "54px", fontWeight: 800, letterSpacing: "-0.035em", lineHeight: 1.1 });
      add(fact, "p", "", name, { fontSize: "32px", fontWeight: 600 });
      rise(fact, at + 2.1 + i * 0.25, { d: 0.4 });
    });
  },
});
