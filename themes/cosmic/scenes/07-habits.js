// Every day of the year as a star. Brighter days had more reading.
scene({
  id: "habits", title: "Reading days", seconds: 6, show: (Y) => Y.days.some((m) => m > 0),
  build({ stage, tl, at, rise, Y }) {
    const read = Y.days.filter((m) => m > 0).length;
    const head = add(stage, "p", "display", "You read on", { position: "absolute", left: "120px", top: "290px", width: "700px", fontSize: "72px" });
    add(head, "span", "", plural(read, "day"), { display: "block" });
    rise(head, at);
    const map = canvasSvg(stage), max = Math.max(...Y.days), left = 178, top = 510, stepX = 22.6, stepY = 45;
    let day = 0;
    for (let m = 0; m < 12; m++) {
      const row = svg(map, "g"), y = top + m * stepY, length = new Date(Date.UTC(Y.year, m + 1, 0)).getUTCDate();
      const name = svg(row, "text", { x: 120, y: y + 9, fill: COLOR.dim, "font-size": 28, "font-weight": 600, "font-family": "Figtree Local" });
      name.textContent = "JFMAMJJASOND"[m];
      for (let d = 0; d < length; d++, day++) {
        const minutes = Y.days[day] ?? 0, best = minutes === max;
        svg(row, "circle", { cx: left + d * stepX, cy: y, r: minutes ? 4 + 7 * Math.sqrt(minutes / max) : 2.2, fill: best ? COLOR.tide : minutes ? COLOR.sun : COLOR.dim, "fill-opacity": minutes ? 0.55 + 0.45 * (minutes / max) : 0.35 });
      }
      tl.fromTo(row, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.5, ease: "power2.out" }, at + 0.35 + m * 0.09);
    }
    const hour = (h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
    // A handful of days is too few to call anything a favorite.
    const facts = read < 7 ? [] : [
      Y.longestStreak > 1 && [plural(Y.longestStreak, "day"), "longest streak"],
      Y.busiestWeekday !== null && [["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][Y.busiestWeekday], "favorite day"],
      Y.busiestHour !== null && [hour(Y.busiestHour), "favorite hour"],
    ].filter(Boolean);
    const row = add(stage, "div", "", "", { position: "absolute", left: "120px", top: "1085px", width: "740px", display: "flex", justifyContent: "space-between" });
    facts.forEach(([value, label], i) => {
      const fact = add(row, "div");
      add(fact, "p", "", value, { fontSize: "46px", fontWeight: 700 });
      add(fact, "p", "dim", label, { fontSize: "30px", fontWeight: 600 });
      rise(fact, at + 1.9 + i * 0.35);
    });
  },
});
