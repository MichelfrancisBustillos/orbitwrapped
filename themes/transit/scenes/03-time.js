// Reading and listening as two lines, each as long as its hours.
scene({
  id: "time", title: "Time spent", seconds: 5, show: (Y) => Y.seconds > 0,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), [value, unit] = duration(Y.seconds).split(" "), col = add(body, "div", "col");
    counter(tl, add(col, "p", "big", ""), Number(value.replace(/,/g, "")), at + 0.2, 330);
    rise(add(col, "p", "big", unit, { fontSize: "120px", marginTop: "14px" }), at + 0.4);
    const parts = timeParts(Y), most = Math.max(...parts.map((p) => p[1])), view = canvasSvg(body);
    parts.forEach(([label, seconds], i) => {
      const y = 880 + i * 150, end = 150 + Math.max(60, (710 * seconds) / most), t = at + 0.7 + i * 0.25;
      run(tl, view, `M-40 ${y}H${end}`, label === "Reading" ? C.blue : C.yellow, t, 1, 40);
      pop(tl, stop(view, end, y, 26), t + 0.85);
      const text = add(body, "p", "col row lead", "", { top: `${y - 84}px` });
      add(text, "span", "", label);
      add(text, "span", "", duration(seconds));
      rise(text, t + 0.2, { y: 20, d: 0.4 });
    });
    timeNotes(Y).forEach((text, i) => rise(add(body, "p", "col small one", text, { top: `${1120 + i * 50}px` }), at + 1.9 + i * 0.15, { y: 20, d: 0.4 }));
  },
});
