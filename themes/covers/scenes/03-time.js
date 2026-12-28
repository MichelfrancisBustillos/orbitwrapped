// One cover, sharp for the time spent reading and faded for the time spent listening.
scene({
  id: "time", title: "Time spent", seconds: 5.5, show: (Y) => Y.seconds > 0, art: (Y) => Y.topBooks[0]?.cover,
  build({ stage, tl, at, rise, Y }) {
    const art = artOf(this), parts = timeParts(Y), listening = Y.listeningSeconds / (Y.readingSeconds + Y.listeningSeconds || 1);
    ground(stage, tl, at, art);
    const [value, unit] = duration(Y.seconds).split(" "), col = add(stage, "div", "col");
    counter(tl, add(col, "p", "thin", "", { marginLeft: "-6px" }), Number(value.replace(/,/g, "")), at + 0.3, 300);
    rise(add(col, "p", "head", unit, { marginTop: "4px" }), at + 0.5);
    const box = { position: "absolute", left: "120px", top: "700px" };
    const img = cover(stage, art, 300, box);
    const faded = cover(stage, art, 300, { ...box, filter: "grayscale(1) brightness(.55)", boxShadow: "none" });
    rise([img, faded], at + 0.5, { y: 120 });
    tl.fromTo(faded, { clipPath: "inset(100% 0 0 0)" }, { clipPath: `inset(${100 * (1 - listening)}% 0 0 0)`, duration: 1, ease: "power2.inOut" }, at + 1.2);
    const labels = add(stage, "div", "", "", { position: "absolute", left: "470px", top: "700px", width: "418px", height: "450px", display: "flex", flexDirection: "column", justifyContent: parts.length > 1 ? "space-between" : "center" });
    parts.forEach(([label, seconds], i) => {
      const part = add(labels, "div");
      fit(add(part, "p", "thin", duration(seconds)), 88, 418);
      add(part, "p", "lead", label === "Reading" ? "reading" : "listening");
      rise(part, at + 1.4 + i * 0.3);
    });
    timeNotes(Y).forEach((text, i) => rise(add(stage, "p", "col small one", text, { top: `${1172 + i * 44}px`, lineHeight: "44px" }), at + 2.2 + i * 0.15, { y: 20, d: 0.4 }));
  },
});
