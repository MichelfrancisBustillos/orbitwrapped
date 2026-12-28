// How many days, and every one of them as a square.
scene({
  id: "habits", title: "Reading days", seconds: 6, ground: "#0A5140", show: (Y) => Y.days.some((m) => m > 0),
  build({ stage, tl, at, rise, Y }) {
    paint(stage, C.forest, C.paper);
    const read = Y.days.filter((m) => m > 0).length;
    const top = add(stage, "div", "col", "", { display: "flex", alignItems: "flex-end", gap: "28px" });
    const number = add(top, "p", "huge", "", { color: C.lemon });
    countUp(tl, number, read, at + 0.05, 260, 1.4, 480);
    const label = add(top, "p", "head", read === 1 ? "day with" : "days with", { fontSize: "62px", paddingBottom: "14px" });
    add(label, "span", "", "a book", { display: "block" });
    tl.fromTo(label, { x: 700 }, { x: 0, duration: 0.6, ease: "expo.out" }, at + 0.25);

    const map = canvasSvg(stage), max = Math.max(...Y.days), left = 170, first = 560, stepX = 23.2, stepY = 43;
    let day = 0;
    for (let m = 0; m < 12; m++) {
      const row = svg(map, "g"), y = first + m * stepY, length = new Date(Date.UTC(Y.year, m + 1, 0)).getUTCDate();
      svg(row, "text", { x: 120, y: y + 11, fill: C.paper, "font-size": 30, "font-weight": 800, "font-family": "Figtree Local" }).textContent = "JFMAMJJASOND"[m];
      for (let d = 0; d < length; d++, day++) {
        const minutes = Y.days[day] ?? 0, size = minutes ? 9 + 13 * Math.sqrt(minutes / max) : 5;
        svg(row, "rect", { x: left + d * stepX - size / 2, y: y - size / 2, width: size, height: size, fill: !minutes ? C.paper : minutes === max ? C.tomato : C.lemon, "fill-opacity": minutes ? 1 : 0.3 });
      }
      tl.fromTo(row, { x: m % 2 ? 1000 : -1000 }, { x: 0, duration: 0.6, ease: "expo.out" }, at + 0.45 + m * 0.07);
    }
    const hour = (h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
    // A handful of days is too few to call anything a favorite.
    const facts = read < 7 ? [] : [
      Y.longestStreak > 1 && [plural(Y.longestStreak, "day"), "longest streak"],
      Y.busiestWeekday !== null && [["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][Y.busiestWeekday], "favorite day"],
      Y.busiestHour !== null && [hour(Y.busiestHour), "favorite hour"],
    ].filter(Boolean);
    const row = add(stage, "div", "col row", "", { top: "1110px" });
    facts.forEach(([value, name], i) => {
      const fact = add(row, "div");
      add(fact, "p", "", value, { fontSize: "52px", fontWeight: 900, letterSpacing: "-0.03em" });
      add(fact, "p", "", name, { fontSize: "30px", fontWeight: 700 });
      rise(fact, at + 1.9 + i * 0.3, { d: 0.4 });
    });
  },
});
