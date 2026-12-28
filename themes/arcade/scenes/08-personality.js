// The reading type as the class of a character.
scene({
  id: "personality", title: "Reading type", seconds: 5.5, show: (Y) => Y.personality,
  build({ stage, tl, at, Y }) {
    const { name, evidence, hue } = Y.personality, color = HUE[hue], card = add(stage, "div", "", "", { position: "absolute", left: "120px", top: "380px", width: "768px", height: "860px", border: `10px solid ${color}`, background: "#101024", padding: "356px 30px 24px", textAlign: "center", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: "26px" });
    show(tl, add(stage, "p", "col head", "Your reading type"), at + 0.2);
    show(tl, card, at + 0.4);
    const art = svg(card, "svg", { width: 748, height: 350, viewBox: "0 0 748 350", style: "position:absolute;left:0;top:0" });
    for (let i = 0; i < 9; i++) svg(art, "rect", { x: 134 + i * 53.4, y: 330, width: 48, height: 12, fill: color });
    const hero = svg(art, "g");
    sprite(hero, [...HERO, ...LEGS[1]], 21, heroColors(color), 262, 36);
    tl.fromTo(hero, { y: 0 }, { y: -12, duration: 0.5, repeat: 10, yoyo: true, ease: jump(1) }, at + 0.4);
    const lines = add(card, "div");
    fitAll(name.split(" ").map((word) => add(lines, "p", "", word, { color })), 80, 660).forEach((el, i) => {
      Object.assign(el.style, { display: "block", lineHeight: 1.35 });
      show(tl, el, at + 0.9 + i * 0.3);
    });
    type(tl, add(card, "p", evidence.length > 45 ? "small" : "lead", "", { textWrap: "balance" }), evidence, at + 1.5, 1.2);
  },
});
