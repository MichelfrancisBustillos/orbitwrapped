// The reading type as the title, watched by a pair of eyes in the dark.
scene({
  id: "personality", title: "Reading type", seconds: 5.5, ground: "#1B1420", show: (Y) => Y.personality,
  build({ stage, tl, at, end, rise, Y }) {
    const { name, evidence, hue } = Y.personality, strip = jacket(stage, this.ground, C.paper), art = canvasSvg(stage);
    dots(stage, HUE[hue], { left: 0, top: "1080px", width: "1080px", height: "840px" }, "radial-gradient(ellipse at 50% 60%, #000 10%, transparent 68%)");
    for (const side of [-1, 1]) {
      const eye = svg(svg(canvasSvg(stage), "g", { transform: `translate(${540 + side * 250} 1540) scale(${side} 1)` }), "g");
      svg(eye, "path", { d: "M-190 40Q-20 -150 200 -90Q160 110 -20 110Q-130 110 -190 40Z", fill: C.paper, stroke: C.ink, "stroke-width": 12 });
      const pupil = svg(eye, "g");
      svg(pupil, "circle", { cx: 20, r: 84, fill: HUE[hue], stroke: C.ink, "stroke-width": 10 });
      svg(pupil, "circle", { cx: 20, r: 40, fill: C.ink });
      svg(pupil, "circle", { cx: 20 - side * 26, cy: -28, r: 15, fill: "#fff" });
      svg(eye, "path", { d: "M-200 40Q-20 -160 210 -96L220 -210H-220Z", fill: C.ink });
      svg(eye, "path", { d: "M-190 -40Q0 -230 230 -170L236 -120Q20 -170 -190 -40Z", fill: HUE[hue] });
      tl.fromTo(eye, { scaleY: 0.02, transformOrigin: "50% 60%" }, { scaleY: 1, duration: 0.3, ease: "power2.out" }, at + 0.5);
      tl.fromTo(eye, { scaleY: 1 }, { scaleY: 0.05, duration: 0.09, yoyo: true, repeat: 1, ease: "none", immediateRender: false }, at + 3);
      // Both look the same way, though one is mirrored.
      tl.fromTo(pupil, { x: side * -34 }, { x: side * 34, duration: 0.6, ease: "power2.inOut" }, at + 1.8);
    }
    strip();
    const col = add(stage, "div", "col");
    rise(add(col, "p", "lead", "Your reading type:"), at + 0.2);
    shouts(tl, col, name.split(" "), at + 0.7, 0.3, { max: 260, color: HUE[hue], shadow: C.red });
    rise(add(col, "p", "lead", evidence, { fontSize: "50px", marginTop: "24px", textWrap: "balance" }), at + 1.4);
  },
});
