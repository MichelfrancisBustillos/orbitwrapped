// The reader's own card, stamped with the year.
scene({
  id: "intro", title: "Opening", seconds: 5,
  build({ stage, tl, at, rise, Y }) {
    const body = card(stage, tl, at, C.buff);
    rule(body, 366, C.red);
    rule(body, 374, C.red);
    add(body, "p", "col lead", "Reader's card");
    const name = add(body, "div", "col", "", { top: "420px", height: "170px", display: "flex", alignItems: "flex-end" });
    fit(add(name, "p", "title typed", Y.name), 150);
    rule(body, 606, C.ink, 120, 768);
    rise(name, at + 0.55);
    stamp(tl, body, at + 1.2, { text: String(Y.year), size: 380, width: 740, style: { position: "absolute", left: "134px", top: "690px" } });
    rise(add(body, "p", "col lead", "Your year in books", { top: "1070px" }), at + 1.6);
    const rand = seeded(Y.year), code = add(body, "div", "col", "", { top: "1160px", height: "84px", display: "flex", gap: "5px", overflow: "hidden" });
    for (let i = 0; i < 90; i++) add(code, "div", "", "", { width: `${3 + Math.floor(rand() * 3) * 4}px`, marginRight: `${Math.floor(rand() * 2) * 4}px`, background: C.ink, flex: "none" });
    tl.fromTo(code, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.7, ease: "none" }, at + 1.9);
  },
});
