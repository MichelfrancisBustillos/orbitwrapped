// The whole year around a calendar ring.
scene({
  id: "habits", title: "Reading days", seconds: 6, show: (Y) => Y.days.some((m) => m > 0),
  build({ stage, tl, at, rise, Y }) {
    const read = Y.days.filter((m) => m > 0).length, map = canvasSvg(stage);
    dayRing(tl, map, { x: 504, y: 680, inner: 215, reach: 112, at: at + 0.05, seconds: 1.9, labels: true });
    const middle = add(stage, "div", "mid", "", { position: "absolute", left: "319px", top: "480px", width: "370px", height: "400px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" });
    const number = add(middle, "p", "title", "");
    countUp(tl, number, read, at + 0.2, 190, 330, 2);
    rise(number, at + 0.1);
    rise(add(middle, "p", "small", read === 1 ? "day with" : "days with", { fontWeight: 400, fontSize: "44px" }), at + 0.5);
    rise(add(middle, "p", "small", "a book", { fontWeight: 400, fontSize: "44px" }), at + 0.5);
    const hour = (h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
    // A handful of days is too few to call anything a favorite.
    const facts = read < 7 ? [] : [
      Y.longestStreak > 1 && [plural(Y.longestStreak, "day"), "longest streak"],
      Y.busiestWeekday !== null && [["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][Y.busiestWeekday], "favorite day"],
      Y.busiestHour !== null && [hour(Y.busiestHour), "favorite hour"],
    ].filter(Boolean);
    const row = add(stage, "div", "col row", "", { top: "1118px" });
    facts.forEach(([value, name], i) => {
      const fact = add(row, "div");
      add(fact, "p", "gold", value, { fontSize: "60px", lineHeight: 1.05 });
      add(fact, "p", "", name, { fontSize: "34px" });
      rise(fact, at + 2.2 + i * 0.25, { d: 0.4 });
    });
  },
});
