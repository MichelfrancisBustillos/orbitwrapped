// A year is one orbit.
scene({
  id: "intro", title: "Opening", seconds: 5, ownExit: true,
  build({ stage, tl, at, end, rise, Y }) {
    const RX = 520, RY = 570, START = Math.PI / 2, LAP = 3.6, STEPS = 72;
    const spot = (turn) => ellipse(START + turn * Math.PI * 2, RX, RY);
    const rings = svg(add(stage, "div", "centre"), "svg", { width: 1400, height: 1400, viewBox: "-700 -700 1400 1400", fill: "none", style: "position:absolute;left:-700px;top:-700px" });
    const ring = svg(rings, "path", { d: `M0 ${RY} A${RX} ${RY} 0 0 1 0 ${-RY} A${RX} ${RY} 0 0 1 0 ${RY}`, stroke: COLOR.tide, "stroke-width": 5, transform: `rotate(${(TILT * 180) / Math.PI})`, pathLength: 100, "stroke-dasharray": 100 });
    const sun = body(stage, "sun", 504, 768, 350);
    const planet = body(add(stage, "div", "centre"), "tide", 0, 0, 32);
    const who = add(stage, "p", "line lead", `${Y.name}, this was your`, { top: "330px" });
    const year = add(stage, "p", "line display", Y.year, { top: "680px", fontSize: "178px", color: COLOR.ink });
    const what = add(stage, "p", "line lead", "One trip around the sun, measured in books.", { top: "1130px", padding: "0 90px" });

    tl.fromTo(sun, { scale: 0.95 }, { scale: 1, duration: 1.1, ease: "power3.out" }, at);
    rise(who, at + 0.2);
    rise(what, at + 1.5);
    tl.fromTo(ring, { attr: { "stroke-dashoffset": 100 } }, { attr: { "stroke-dashoffset": 0 }, duration: LAP, ease: "none" }, at + 0.4);
    gsap.set(planet, { x: spot(0).x, y: spot(0).y });
    tl.to(planet, { keyframes: Array.from({ length: STEPS + 1 }, (_, i) => ({ x: spot(i / STEPS).x, y: spot(i / STEPS).y, duration: i ? LAP / STEPS : 0, ease: "none" })) }, at + 0.4);
    for (let m = 0; m < 12; m++) {
      const tick = svg(rings, "circle", { cx: spot(m / 12).x, cy: spot(m / 12).y, r: 0, fill: COLOR.bone });
      tl.fromTo(tick, { attr: { r: 0 } }, { attr: { r: 9 }, duration: 0.35, ease: "back.out(3)" }, at + 0.4 + (LAP * m) / 12);
    }
    // Fly into the sun.
    tl.to([who, what, year, planet, rings], { opacity: 0, duration: 0.3, ease: "power1.in" }, end - 0.7);
    tl.to(sun, { scale: 7, duration: 0.6, ease: "power2.in" }, end - 0.64);
  },
});
