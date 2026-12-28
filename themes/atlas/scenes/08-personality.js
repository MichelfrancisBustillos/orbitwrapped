// The reading type, with its own engraved emblem.
scene({
  id: "personality", title: "Reading type", seconds: 5.5, show: (Y) => Y.personality,
  build({ stage, tl, at, rise, Y }) {
    const { name, evidence, hue } = Y.personality, color = HUE[hue], x = 504, y = 600;
    const map = canvasSvg(stage), defs = svg(map, "defs"), t = at + 0.35;
    const shade = hatch(defs, "shade", color, 11, 45, 3);
    const line = (d, delay = 0, d2 = 1, attrs = {}) => ink(tl, map, d, t + delay, d2, { stroke: color, "stroke-width": 4, ...attrs });
    const appear = (attrs, delay = 0.6) => tl.fromTo(svg(map, "path", attrs), { opacity: 0 }, { opacity: 1, duration: 0.6 }, t + delay);
    const shine = (sx, sy, size, delay = 0.8, tint = C.ivory) => twinkle(tl, star(map, sx, sy, size, tint), t + delay);
    const world = (cx, cy, r) => {
      svg(map, "circle", { cx, cy, r, fill: C.night });
      appear({ d: `M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx} ${cy + r}A${r * 0.55} ${r} 0 0 0 ${cx} ${cy - r}Z`, fill: shade });
      line(circle(cx, cy, r));
    };
    const EMBLEMS = {
      // A crescent.
      Nightfarer() {
        const moon = `M${x + 60} ${y - 180}A190 190 0 1 0 ${x + 60} ${y + 180}A150 150 0 1 1 ${x + 60} ${y - 180}Z`;
        svg(map, "path", { d: moon, fill: C.night });
        appear({ d: moon, fill: shade });
        line(moon, 0, 1.3);
        shine(x + 95, y - 30, 48); shine(x + 185, y - 120, 20, 1); shine(x + 170, y + 90, 26, 1.2);
      },
      // A sun coming over the horizon.
      "First Light"() {
        for (let i = 0; i < 17; i++) {
          const turn = -0.25 + i / 32;
          line(through([polar(x, y + 120, 165, turn), polar(x, y + 120, i % 2 ? 215 : 270, turn)]), 0.5 + i * 0.04, 0.4, { "stroke-width": i % 2 ? 4 : 8 });
        }
        const disc = `M${x - 140} ${y + 120}A140 140 0 0 1 ${x + 140} ${y + 120}Z`;
        svg(map, "path", { d: disc, fill: C.night });
        appear({ d: disc, fill: shade }, 0.4);
        line(disc);
        line(through([[x - 330, y + 120], [x + 330, y + 120]]), 0, 0.8);
        line(through([[x - 230, y + 145], [x + 230, y + 145]]), 0.2, 0.8);
        line(through([[x - 120, y + 170], [x + 120, y + 170]]), 0.4, 0.8);
      },
      // A comet on its way.
      "Weekend Voyager"() {
        [-3, -2, -1, 0, 1, 2, 3].forEach((n) => line(`M${x + 150 - n * 14} ${y - 90 + n * 14}Q${x - 60 - n * 10} ${y + 10 + n * 30} ${x - 290 + Math.abs(n) * 34} ${y + 130 + n * 24}`, 0.3 + Math.abs(n) * 0.1, 0.9));
        shine(x + 160, y - 100, 105, 0.1, color); shine(x - 180, y - 100, 20, 1); shine(x + 220, y + 110, 26, 1.2);
      },
      // Sound as rings around a star.
      "Open Ear"() {
        [90, 125, 160, 195].forEach((r, i) => line(circle(x, y, r), 0.3 + i * 0.2, 0.9, { "stroke-width": 6 - i }));
        shine(x, y, 70, 0.1, color);
      },
      // One bright star on a fixed point.
      "Constant Star"() {
        line(circle(x, y, 130), 0.3);
        line(circle(x, y, 142), 0.4, 1, { "stroke-width": 2 });
        shine(x, y, 195, 0, color);
      },
      // A world and the moon that never leaves it.
      "Loyal Moon"() {
        line(circle(x, y, 195), 0.3, 1.2, { "stroke-width": 2 });
        world(x, y, 105);
        world(...polar(x, y, 195, 0.13), 40);
      },
      // The loop a planet makes against the stars. "Planet" is Greek for wanderer.
      Wanderer() {
        line(`M${x - 320} ${y + 130}C${x - 60} ${y + 60} ${x + 210} ${y - 10} ${x + 130} ${y - 110}C${x + 60} ${y - 190} ${x - 90} ${y - 120} ${x - 50} ${y - 10}C${x - 10} ${y + 90} ${x + 180} ${y + 60} ${x + 320} ${y - 60}`, 0.1, 1.8, { "stroke-width": 5 });
        shine(x - 320, y + 130, 22, 0.1); shine(x + 135, y - 105, 32, 0.8); shine(x - 52, y - 20, 26, 1.1); shine(x + 320, y - 60, 72, 1.6, color);
      },
    };
    (EMBLEMS[name] ?? EMBLEMS["Weekend Voyager"])();
    const col = add(stage, "div", "col mid", "", { top: "300px" });
    rise(add(col, "p", "lead", "Your reading type"), at + 0.1);
    const low = add(stage, "div", "col mid", "", { top: "880px" });
    const title = add(low, "div");
    fit(add(title, "p", "title", name), 170).style.color = color;
    rise(title, at + 1.1);
    rise(add(low, "p", "lead", evidence, { marginTop: "30px", textWrap: "balance" }), at + 1.6);
  },
});
