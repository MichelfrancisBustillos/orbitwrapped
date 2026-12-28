// Total time, then a bar cut into reading and listening.
scene({
  id: "time", title: "Time spent", seconds: 5, ground: "#FF5A36", show: (Y) => Y.seconds > 0,
  build({ stage, tl, at, rise, Y }) {
    paint(stage, C.tomato);
    const col = add(stage, "div", "col", "", { top: "300px" });
    const [value, unit] = duration(Y.seconds).split(" ");
    const number = add(col, "p", "huge", "");
    countUp(tl, number, Number(value.replace(/,/g, "")), at + 0.05, 420);
    tl.fromTo(number, { x: -900 }, { x: 0, duration: 0.6, ease: "expo.out" }, at + 0.05);
    slam(tl, col, unit, at + 0.4, { max: 190, style: { marginTop: "12px" } });
    const days = Y.seconds / 86400;
    rise(add(col, "p", "lead", days >= 1.5 ? `That is ${num(days)} full days.` : "Every minute of it in books.", { marginTop: "18px" }), at + 0.9);

    const parts = [["Reading", Y.readingSeconds, C.ink], ["Listening", Y.listeningSeconds, C.paper]].filter((p) => p[1] >= 60);
    const low = add(stage, "div", "col", "", { top: "930px" });
    const bar = add(low, "div", "", "", { display: "flex", height: "110px", width: "768px" });
    tl.fromTo(bar, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 0.8, ease: "expo.out" }, at + 1.3);
    parts.forEach(([label, seconds, color], i) => {
      add(bar, "div", "", "", { background: color, flex: `${seconds} 0 0px` });
      const line = add(low, "p", "small row", "", { marginTop: i ? "6px" : "22px" });
      const name = add(line, "span", "", "", { display: "flex", alignItems: "center", gap: "16px" });
      add(name, "span", "", "", { width: "26px", height: "26px", background: color });
      add(name, "span", "", label);
      add(line, "span", "", duration(seconds));
      rise(line, at + 1.6 + i * 0.15, { y: 20, d: 0.4 });
    });
    if (Y.topNarrator) rise(add(low, "p", "small one", `Most heard voice: ${Y.topNarrator}`, { marginTop: "26px" }), at + 2.2);
  },
});
