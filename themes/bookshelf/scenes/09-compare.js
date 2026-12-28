// Last year, this year and the goal as piles of books.
scene({
  id: "compare", title: "Last year and goal", seconds: 5, show: (Y) => Y.previous || Y.goal,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), { head, note, bars } = comparison(Y), col = add(body, "div", "col"), rand = seeded(12), view = canvasSvg(body);
    add(col, "p", "head", head, { textWrap: "balance" });
    if (note) add(col, "p", "lead", note, { marginTop: "12px" });
    rise(col, at + 0.2);
    const max = Math.max(...bars.map((b) => b.value), 1), width = 768 / bars.length, thick = 24;
    bars.forEach(({ kind, label, value }, i) => {
      const x = 120 + width * (i + 0.5), count = Math.max(value ? 1 : 0, Math.round((20 * value) / max)), t = at + 0.5 + i * 0.25;
      const pile = Array.from({ length: count }, (_, n) => {
        const w = 178 + rand() * 40, g = svg(view, "g"), left = x - w / 2 + rand() * 12 - 6, y = BOARD - (n + 1) * thick, color = kind === "now" ? [SPINES[0], SPINES[6], SPINES[2]][n % 3] : kind === "before" ? [SPINES[1], SPINES[5]][n % 2] : "none";
        // The goal is only an outline: those books are not there yet.
        svg(g, "rect", { x: left, y: y + 1, width: w, height: thick - 2, rx: 4, fill: color, stroke: kind === "goal" ? C.brass : "none", "stroke-width": 3 });
        if (kind !== "goal") for (const e of [12, w - 18]) svg(g, "rect", { x: left + e, y: y + 1, width: 6, height: thick - 2, fill: C.brass, "fill-opacity": 0.8 });
        return g;
      });
      if (pile.length) place(tl, pile, t, 0.9, 0.25);
      const text = add(body, "div", "", "", { position: "absolute", left: `${x - width / 2}px`, top: `${BOARD - count * thick - 160}px`, width: `${width}px`, textAlign: "center" });
      add(text, "p", "small", label);
      fit(add(text, "p", "serif", num(value), { color: kind === "now" ? C.brass : C.cream }), 100, width - 20);
      rise(text, t + 0.7, { d: 0.4 });
    });
  },
});
