// Reading and listening as two bodies, sized by their hours.
scene({
  id: "time", title: "Time spent", seconds: 5, show: (Y) => Y.seconds > 0,
  build({ stage, tl, at, rise, Y }) {
    const col = add(stage, "div", "col mid");
    const total = fit(add(col, "p", "display", duration(Y.seconds)), 118);
    const days = Y.seconds / 86400;
    const sub = add(col, "p", "lead dim", days >= 1.5 ? `That is ${num(days)} full days.` : "Every minute of it in books.", { marginTop: "20px" });
    rise(total, at);
    rise(sub, at + 0.35);

    const parts = [["sun", "Reading", Y.readingSeconds], ["tide", "Listening", Y.listeningSeconds]].filter((p) => p[2] >= 60);
    const max = Math.max(...parts.map((p) => p[2]));
    const radius = (s) => Math.max(34, 180 * Math.sqrt(s / max));
    const gap = 56, width = parts.reduce((w, p) => w + radius(p[2]) * 2, gap * (parts.length - 1));
    let x = 504 - width / 2;
    parts.forEach(([cls, label, seconds], i) => {
      const r = radius(seconds), cx = x + r;
      x += r * 2 + gap;
      const globe = body(stage, cls, cx, 790, r);
      const text = add(stage, "p", "small mid", label, { position: "absolute", left: `${cx - 160}px`, width: "320px", top: "1000px" });
      if (parts.length > 1) add(text, "span", "dim", duration(seconds), { display: "block" });
      else text.textContent = label === "Reading" ? "All of it with your eyes" : "All of it by ear";
      tl.fromTo(globe, { scale: 0, x: i ? 260 : -260 }, { scale: 1, x: 0, duration: 1.1, ease: "power3.out" }, at + 0.4 + i * 0.15);
      tl.to(globe, { y: i ? 16 : -16, duration: 2.6, ease: "sine.inOut" }, at + 1.7);
      rise(text, at + 1.2 + i * 0.2);
    });
    if (Y.topNarrator) {
      const voice = add(stage, "p", "line small one", "Most heard voice: ", { top: "1150px" });
      add(voice, "span", "gold", Y.topNarrator);
      rise(voice, at + 2.1);
    }
  },
});
