// The time as a score, with a meter for reading and one for listening.
scene({
  id: "time", title: "Time spent", seconds: 5, show: (Y) => Y.seconds > 0,
  build({ stage, tl, at, Y }) {
    const col = add(stage, "div", "col"), [value, unit] = duration(Y.seconds).split(" "), parts = timeParts(Y), sum = parts.reduce((n, p) => n + p[1], 0);
    const score = add(col, "div");
    title(score, value, 220, C.cyan, "#3D5BFF");
    slide(tl, score, at + 0.2);
    show(tl, add(col, "p", "", unit, { fontSize: "64px", lineHeight: 1.4, marginTop: "18px" }), at + 0.6);
    parts.forEach(([label, seconds], i) => {
      const y = 720 + i * 150, t = at + 0.9 + i * 0.35, color = [C.pink, C.yellow][label === "Reading" ? 0 : 1];
      const line = add(stage, "p", "col small row", "", { top: `${y}px`, color });
      add(line, "span", "", label);
      add(line, "span", "", duration(seconds));
      show(tl, line, t);
      meter(tl, stage, y + 52, seconds / sum, color, t);
    });
    const notes = add(stage, "div", "col", "", { top: `${730 + parts.length * 150}px` });
    timeNotes(Y).forEach((text, i) => show(tl, add(notes, "p", "small two", text, { marginBottom: "14px" }), at + 1.9 + i * 0.3));
  },
});
