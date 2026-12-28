// The reading type as one large stamp.
scene({
  id: "personality", title: "Reading type", seconds: 5.5, show: (Y) => Y.personality,
  build({ stage, tl, at, rise, Y }) {
    const body = card(stage, tl, at, C.salmon), { name, evidence, hue } = Y.personality;
    add(body, "p", "col head", "Your reading type", { top: "284px" });
    rule(body, 396, C.ink);
    const box = add(body, "div", "col", "", { top: "420px", height: "480px", display: "flex", alignItems: "center", justifyContent: "center" });
    stamp(tl, box, at + 0.9, { text: name.split(" "), color: HUE[hue], turn: -7, size: 190, width: 600, style: { border: "14px solid", borderRadius: "26px", padding: "44px 50px 50px", textAlign: "center" } });
    // The knock of the stamp moves the card.
    tl.fromTo(box, { y: 0 }, { y: 7, duration: 0.05, yoyo: true, repeat: 1, ease: "none" }, at + 1.1);
    [928, 1006, 1084, 1162, 1240].forEach((y) => rule(body, y));
    rise(add(body, "p", "col typed", evidence, { top: "938px", fontSize: "50px", lineHeight: "78px" }), at + 1.5);
  },
});
