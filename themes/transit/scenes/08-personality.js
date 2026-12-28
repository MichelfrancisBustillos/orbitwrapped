// The reading type as one very large route bullet, where all lines meet.
scene({
  id: "personality", title: "Reading type", seconds: 5.5, show: (Y) => Y.personality,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), { name, evidence, hue } = Y.personality, view = canvasSvg(body);
    ["M-40 420H240L504 684", "M1120 480H700L504 684", "M-40 960H230L504 684", "M1120 900H720L504 684"].forEach((d, i) => run(tl, view, d, LINES[i], at + 0.3 + i * 0.12, 0.7, 34));
    const bullet = add(body, "div", "", "", { position: "absolute", left: "174px", top: "354px", width: "660px", height: "660px", borderRadius: "50%", border: `26px solid ${C.ink}`, background: HUE[hue], color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" });
    add(bullet, "p", "lead", "Your reading type", { marginBottom: "16px" });
    fitAll(name.split(" ").map((word) => add(add(bullet, "div"), "p", "big", word, { lineHeight: 1 })), 148, 520);
    tl.fromTo(bullet, { scale: 0 }, { scale: 1, duration: 0.6, ease: "back.out(1.4)" }, at + 0.7);
    rise(add(body, "p", "col lead", evidence, { top: "1062px", textAlign: "center", textWrap: "balance", fontSize: "50px" }), at + 1.3);
  },
});
