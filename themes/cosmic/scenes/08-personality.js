// The reading type, as a ringed planet.
scene({
  id: "personality", title: "Reading type", seconds: 5.5, show: (Y) => Y.personality,
  build({ stage, tl, at, rise, Y }) {
    const { name, evidence, hue } = Y.personality;
    rise(add(stage, "p", "line lead", "Your reading type", { top: "300px" }), at);
    const back = canvasSvg(stage), globe = body(stage, hue, 504, 640, 180), front = canvasSvg(stage);
    const color = hue === "tide" ? COLOR.sun : COLOR.tide;
    const half = (layer, sweep) => svg(layer, "path", { d: `M174 640 A330 78 0 0 ${sweep} 834 640`, stroke: color, "stroke-width": 12, "stroke-linecap": "round", transform: "rotate(-16 504 640)", pathLength: 100, "stroke-dasharray": 100 });
    tl.fromTo(globe, { scale: 0 }, { scale: 1, duration: 0.9, ease: "back.out(1.4)" }, at + 0.25);
    tl.fromTo([half(back, 1), half(front, 0)], { attr: { "stroke-dashoffset": 100 } }, { attr: { "stroke-dashoffset": 0 }, duration: 1.1, ease: "power2.inOut" }, at + 0.6);
    const title = add(stage, "div", "line", "", { top: "905px" });
    rise(fit(add(title, "p", "display", name), 120), at + 1.1, { y: 60, d: 0.7 });
    rise(add(stage, "p", "line lead", evidence, { top: "1060px", padding: "0 50px" }), at + 1.7);
    tl.to([globe, front, back], { y: -14, duration: 3, ease: "sine.inOut" }, at + 2);
  },
});
