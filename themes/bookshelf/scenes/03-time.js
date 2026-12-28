// The time as a run of books, split into read and heard, next to a clock.
scene({
  id: "time", title: "Time spent", seconds: 5, show: (Y) => Y.seconds > 0,
  build({ stage, tl, at, end, rise, Y }) {
    const body = arrive(stage, tl, at), col = add(body, "div", "col", "", { top: "270px" }), [value, unit] = duration(Y.seconds).split(" "), parts = timeParts(Y), colors = { Reading: SPINES[0], Listening: SPINES[2] };
    const top = add(col, "div", "", "", { display: "flex", alignItems: "baseline", gap: "24px" });
    fit(add(top, "p", "serif", value, { lineHeight: 1 }), 290, 540);
    add(top, "p", "head", unit);
    rise(top, at + 0.3);
    parts.forEach(([label, seconds], i) => {
      const row = add(col, "p", "lead", "", { display: "flex", alignItems: "center", gap: "20px" });
      add(row, "span", "", "", { width: "22px", height: "44px", borderRadius: "3px", background: colors[label], boxShadow: `0 0 0 3px ${C.cream}` });
      add(row, "span", "", `${label}: ${duration(seconds)}`);
      row.style.marginTop = i ? "10px" : "14px";
      rise(row, at + 0.7 + i * 0.15, { d: 0.4 });
    });
    timeNotes(Y).forEach((text, i) => rise(add(col, "p", "small one", text, { marginTop: i ? 0 : "20px" }), at + 1.1 + i * 0.15, { d: 0.4 }));
    const view = canvasSvg(body), rand = seeded(7), sum = parts.reduce((n, p) => n + p[1], 0), all = [], width = 450;
    let x = 110;
    for (const [label, seconds] of parts) {
      const next = x + Math.max(14, (width * seconds) / sum);
      all.push(...books(view, x, next, BOARD, 300, Math.min(26, next - x), rand, colors[label]));
      x = next;
    }
    place(tl, all, at + 0.8, 1);
    const clock = svg(svg(view, "g", { transform: `translate(760 ${BOARD - 190})` }), "g");
    svg(clock, "path", { d: "M-150 190V-20A150 150 0 0 1 150 -20V190Z", fill: C.dark });
    svg(clock, "path", { d: "M-134 170V-20A134 134 0 0 1 134 -20V170Z", fill: C.oak });
    svg(clock, "circle", { cy: -14, r: 114, fill: C.brass });
    svg(clock, "circle", { cy: -14, r: 102, fill: C.page });
    const face = svg(clock, "g", { transform: "translate(0 -14)" });
    for (let i = 0; i < 12; i++) svg(face, "rect", { x: -3, y: -94, width: 6, height: i % 3 ? 12 : 24, fill: C.ink, transform: `rotate(${i * 30})` });
    for (const [w, h, turns] of [[6, 54, 0.4], [4, 82, 4]]) tl.fromTo(svg(face, "path", { d: `M${-w} 14L-2 ${-h}H2L${w} 14Z`, fill: C.ink }), { rotation: 0, svgOrigin: "0 0" }, { rotation: 360 * turns, duration: end - at, ease: "none" }, at);
    svg(face, "circle", { r: 9, fill: C.brass });
  },
});
