// A spine for every day with a book, as tall as the day was long. Days without one leave a gap.
scene({
  id: "habits", title: "Reading days", seconds: 6, show: (Y) => Y.days.some((m) => m > 0),
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), read = readDays(Y), max = Math.max(...Y.days), rand = seeded(read), view = canvasSvg(body), pitch = 156, w = 256 / 31;
    const top = add(body, "div", "col", "", { top: "268px", display: "flex", alignItems: "center", gap: "28px" });
    counter(tl, add(top, "p", "serif", "", { lineHeight: 1 }), read, at + 0.3, 200, 420, 1.6);
    add(top, "p", "serif", read === 1 ? "day with a book" : "days with a book", { fontSize: "70px", lineHeight: 1, width: "330px", textWrap: "balance" });
    rise(top, at + 0.2);
    shade(view);
    for (let r = 0; r < 4; r++) plank(view, 590 + r * pitch, 84, 840, 10);
    const quarters = [[], [], [], []];
    eachDay(Y, (m, d, minutes) => {
      if (minutes) quarters[Math.floor(m / 3)].push(spine(view, 120 + (m % 3) * 256 + d * w, 590 + Math.floor(m / 3) * pitch, w - 1, 26 + 78 * Math.sqrt(minutes / max), minutes === max ? C.cream : pick(rand), rand));
    });
    quarters.forEach((row, r) => row.length && place(tl, row, at + 0.5 + r * 0.35, 0.9));
    const names = Array.from({ length: 12 }, (_, m) => add(body, "p", "", ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m], { position: "absolute", left: `${120 + (m % 3) * 256}px`, top: `${603 + Math.floor(m / 3) * pitch}px`, fontSize: "28px", fontWeight: 600, lineHeight: 1.1 }));
    rise(names, at + 0.4, { y: 0, d: 0.4 });
    const row = add(body, "div", "col row", "", { top: "1122px" });
    habitFacts(Y).forEach(([value, name], i) => {
      const fact = add(row, "div");
      add(fact, "p", "serif", value, { fontSize: "54px" });
      add(fact, "p", "", name, { fontSize: "30px", fontWeight: 600 });
      rise(fact, at + 2.1 + i * 0.25, { d: 0.4 });
    });
  },
});
