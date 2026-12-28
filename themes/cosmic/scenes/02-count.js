// Finished books in orbit around their number.
scene({
  id: "count", title: "Books finished", seconds: 5, ownExit: true, show: (Y) => Y.booksFinished > 0,
  build({ stage, tl, at, end, rise, Y, previous }) {
    if (previous === "intro") tl.fromTo(add(stage, "div", "fill", "", { background: COLOR.sun }), { opacity: 1 }, { opacity: 0, duration: 0.55, ease: "power2.out" }, at);
    const moons = add(stage, "div", "centre");
    orbitCovers(tl, moons, Y.covers, { at, seconds: 5, rx: 560, ry: 640, width: 190, turn: 0.62 });
    const count = add(stage, "p", "line display", 0, { top: "610px", fontSize: Y.booksFinished > 999 ? "230px" : "330px", fontWeight: 900 });
    const label = add(stage, "p", "line lead", Y.booksFinished === 1 ? "book finished" : "books finished", { top: "930px" });
    const pages = add(stage, "p", "line lead dim", Y.pages ? `${num(Y.pages)} pages` : "", { top: "1005px" });
    tl.fromTo(moons, { scale: 0.2, rotation: -40 }, { scale: 1, rotation: 0, duration: 1.4, ease: "power4.out" }, at);
    tl.fromTo(count, { textContent: 0, scale: 0.7 }, { textContent: Y.booksFinished, scale: 1, modifiers: { textContent: (n) => num(parseFloat(n)) }, duration: 1.7, ease: "power3.out" }, at + 0.05);
    rise(label, at + 0.5);
    rise(pages, at + 1.6);
    tl.to(moons, { scale: 2.6, opacity: 0, duration: 0.5, ease: "power1.in" }, end - 0.5);
    tl.to([count, label, pages], { opacity: 0, duration: 0.3, ease: "power1.in" }, end - 0.35);
  },
});
