// The reading type in its own color, over a hand of covers.
scene({
  id: "personality", title: "Reading type", seconds: 5.5, show: (Y) => Y.personality,
  build({ stage, tl, at, end, rise, Y }) {
    const { name, evidence, hue } = Y.personality;
    ground(stage, tl, at, artOf(this));
    const tint = add(stage, "div", "fill", "", { background: HUE[hue], mixBlendMode: "color" });
    tl.fromTo(tint, { opacity: 0 }, { opacity: 0.8, duration: 1 }, at + 0.4);
    const col = add(stage, "div", "col");
    rise(add(col, "p", "lead", "Your reading type"), at + 0.2);
    const lines = name.split(" ").map((word) => add(add(col, "div", "", "", { marginTop: "14px" }), "p", "thin", word, { lineHeight: 1 }));
    fitAll(lines, 230, 768);
    rise(lines.map((l) => l.parentNode), at + 0.5, { y: 90, d: 0.8, stagger: 0.15 });
    rise(add(col, "p", "lead", evidence, { marginTop: "36px", textWrap: "balance" }), at + 1.2);
    const hand = add(stage, "div", "fill");
    fan(tl, hand, [3, 6, 9].map(shelf), { x: 540, y: 1290, width: 360, spread: 20, at: at + 0.6 });
    tl.fromTo(hand, { rotation: 4, transformOrigin: "50% 100%" }, { rotation: -4, duration: end - at, ease: "none" }, at);
  },
});
