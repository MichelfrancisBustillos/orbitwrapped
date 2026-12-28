// The year on a departure board, held long enough to screenshot.
scene({
  id: "summary", title: "Summary", seconds: 6.5,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), board = add(body, "div", "", "", { position: "absolute", left: "72px", top: "262px", width: "864px", height: "1000px", background: C.ink, color: "#fff", borderRadius: "14px", padding: "24px 48px" });
    const head = add(board, "div", "row", "", { height: "150px", alignItems: "center" });
    add(head, "p", "big", Y.year, { fontSize: "150px" });
    fit(add(add(head, "div"), "p", "", Y.name, { fontWeight: 700, letterSpacing: "-0.03em" }), 72, 360);
    const rows = [...yearStats(Y).map(([value, label]) => [label[0].toUpperCase() + label.slice(1), value]), ...yearTops(Y)];
    rows.forEach(([label, value], i) => {
      const row = add(board, "p", "row", "", { height: "102px", alignItems: "center", borderTop: "3px solid #4A4E58" });
      const bullet = add(row, "span", "", "", { display: "flex", alignItems: "center", gap: "22px", flex: "none", fontSize: "40px", fontWeight: 600 });
      add(bullet, "span", "", "", { width: "34px", height: "34px", borderRadius: "50%", background: ["#FF5247", "#3F97FF", C.yellow, "#21B565", "#B07BE0"][i % 5] });
      add(bullet, "span", "", label);
      add(row, "span", "one", value, { fontSize: "50px", fontWeight: 800, letterSpacing: "-0.025em", color: C.yellow });
      tl.fromTo(row, { rotationX: -90, opacity: 0, transformOrigin: "50% 0%", transformPerspective: 900 }, { rotationX: 0, opacity: 1, duration: 0.35, ease: "power2.out" }, at + 0.5 + i * 0.13);
    });
    rise(add(board, "p", "", "OrbitWrapped", { position: "absolute", left: "48px", bottom: "26px", fontSize: "32px", fontWeight: 800 }), at + 1.7);
  },
});
