// Last year, this year and the goal as piles of cards.
scene({
  id: "compare", title: "Last year and goal", seconds: 5, show: (Y) => Y.previous || Y.goal,
  build({ stage, tl, at, rise, Y }) {
    const body = card(stage, tl, at, C.green), { head, note, bars } = comparison(Y), col = add(body, "div", "col", "", { top: "284px" });
    rise(add(col, "p", "head", head), at + 0.4);
    if (note) rise(add(col, "p", "small red", note, { marginTop: "14px" }), at + 1.7);
    const base = 1160, max = Math.max(...bars.map((b) => b.value), 1), gap = 36, width = (768 - gap * (bars.length - 1)) / bars.length, papers = { before: C.blue, now: C.buff, goal: C.salmon };
    rule(body, base, C.ink, 120, 768);
    bars.forEach(({ kind, label, value }, i) => {
      const height = Math.max(9, (460 * value) / max), left = 120 + i * (width + gap), t = at + 0.6 + i * 0.2, place = { position: "absolute", left: `${left}px`, width: `${width}px`, textAlign: "center" };
      const pile = add(body, "div", "", "", { ...place, top: `${base - height}px`, height: `${height}px`, background: edges(papers[kind], 0), outline: `3px solid ${C.ink}` });
      tl.fromTo(pile, { clipPath: "inset(100% -4px -4px -4px)" }, { clipPath: "inset(-1% -4px -4px -4px)", duration: 0.8, ease: "power2.out" }, t);
      const count = add(body, "div", "", "", { ...place, top: `${base - height - 122}px` });
      fit(add(count, "p", "title", num(value)), 104, width);
      rise(count, t + 0.5, { d: 0.4 });
      rise(add(body, "p", "lead", label, { ...place, top: `${base + 14}px` }), t, { y: 20, d: 0.35 });
    });
  },
});
