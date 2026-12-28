// A punched card: every hole is a two-hundredth of the time, split into reading and listening.
scene({
  id: "time", title: "Time spent", seconds: 5, show: (Y) => Y.seconds > 0,
  build({ stage, tl, at, rise, Y }) {
    const body = card(stage, tl, at, C.salmon), parts = timeParts(Y), colors = { Reading: C.ink, Listening: C.red };
    const [value, unit] = duration(Y.seconds).split(" "), top = add(body, "div", "col");
    counter(tl, add(top, "p", "title", "", { marginTop: "-20px" }), Number(value.replace(/,/g, "")), at + 0.4, 340);
    rise(add(top, "p", "head", unit, { marginTop: "4px" }), at + 0.6);
    const map = canvasSvg(body), sum = parts.reduce((n, p) => n + p[1], 0), reading = (200 * (parts.find((p) => p[0] === "Reading")?.[1] ?? 0)) / sum;
    for (let c = 0; c < 25; c++) {
      const column = svg(map, "g");
      for (let r = 0; r < 8; r++) svg(column, "rect", { x: 120 + c * 31, y: 740 + r * 31, width: 23, height: 23, rx: 3, fill: c * 8 + r < Math.round(reading) ? colors.Reading : colors.Listening });
      tl.fromTo(column, { opacity: 0, y: -26 }, { opacity: 1, y: 0, duration: 0.18, ease: "power2.out" }, at + 0.8 + c * 0.05);
    }
    const low = add(body, "div", "col", "", { top: "1014px" });
    parts.forEach(([label, seconds], i) => {
      const line = add(low, "p", "small row", "", { padding: "1px 0" }), name = add(line, "span", "", "", { display: "flex", alignItems: "center", gap: "18px" });
      add(name, "span", "", "", { width: "23px", height: "23px", borderRadius: "3px", background: colors[label] });
      add(name, "span", "", label);
      add(line, "span", "", duration(seconds));
      rise(line, at + 1.7 + i * 0.15, { y: 20, d: 0.4 });
    });
    timeNotes(Y).forEach((text, i) => rise(add(low, "p", "one", text, { fontSize: "40px", marginTop: i ? 0 : "14px" }), at + 2.1 + i * 0.15, { y: 20, d: 0.4 }));
  },
});
