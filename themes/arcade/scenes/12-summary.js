// The final score, held long enough to screenshot.
scene({
  id: "summary", title: "Summary", seconds: 6.5,
  build({ stage, tl, at, Y }) {
    const col = add(stage, "div", "col"), head = add(col, "div");
    title(head, "FINAL SCORE", 68, C.yellow, C.pink);
    show(tl, head, at + 0.2);
    show(tl, fit(add(col, "p", "", `${Y.name} ${Y.year}`, { color: C.cyan, marginTop: "30px", lineHeight: 1.4 }), 46), at + 0.5);
    yearStats(Y).forEach(([value, label], i) => {
      const line = add(stage, "p", "col row", "", { top: `${508 + i * 82}px`, fontSize: "30px", lineHeight: "70px" });
      add(line, "span", "", label);
      add(line, "span", "", value, { fontSize: "44px", color: C.yellow });
      show(tl, line, at + 0.8 + i * 0.25);
    });
    yearTops(Y).forEach(([label, value], i) => {
      const y = 866 + i * 124;
      const text = add(stage, "div", "col", "", { top: `${y}px`, borderTop: `6px solid ${NEON[[0, 2, 3][i]]}`, paddingTop: "10px" });
      add(text, "p", "", label, { fontSize: "26px", lineHeight: 1.5, color: NEON[[0, 2, 3][i]] });
      add(text, "p", "one", value, { fontSize: "34px", lineHeight: 1.5 });
      show(tl, text, at + 1.9 + i * 0.25);
    });
  },
});
