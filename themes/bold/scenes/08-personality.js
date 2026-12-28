// The reading type as a poster, each word as wide as the frame allows.
scene({
  id: "personality", title: "Reading type", seconds: 5.5, ground: (Y) => HUE[Y.personality.hue], show: (Y) => Y.personality,
  build({ stage, tl, at, end, rise, Y }) {
    const { name, evidence, hue } = Y.personality;
    paint(stage, HUE[hue]);
    // The name runs past above and below, a shade off the background.
    const shade = "rgba(20,17,15,.1)";
    strip(tl, stage, { at, seconds: end - at, top: -30, speed: 200, make: words(name, 280, shade) });
    strip(tl, stage, { at, seconds: end - at, top: 1300, speed: -200, make: words(name, 280, shade) });
    strip(tl, stage, { at, seconds: end - at, top: 1570, speed: 200, make: words(name, 280, shade) });
    const col = add(stage, "div", "col", "", { height: "950px", display: "flex", flexDirection: "column", justifyContent: "center" });
    rise(add(col, "p", "lead", "Your reading type"), at + 0.1);
    name.split(" ").forEach((word, i) => {
      const line = slam(tl, col, word, at + 0.4 + i * 0.22, { max: 330, style: { marginTop: "26px" } });
      line.style.transformOrigin = "0% 50%";
      tl.fromTo(line, { scaleX: 1.25 }, { scaleX: 1, duration: 0.7, ease: "expo.out" }, at + 0.4 + i * 0.22);
    });
    rise(add(col, "p", "lead", evidence, { marginTop: "44px" }), at + 1.4);
  },
});
