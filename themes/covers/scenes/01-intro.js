// The year above a hand of covers.
scene({
  id: "intro", title: "Opening", seconds: 5,
  build({ stage, tl, at, end, rise, Y }) {
    ground(stage, tl, at, artOf(this));
    const hand = add(stage, "div", "fill");
    fan(tl, hand, SHELF.length ? SHELF.slice(0, 7) : [null, null, null], { x: 540, y: 960, width: 400, spread: 13, at: at + 0.1 });
    tl.fromTo(hand, { rotation: -3, transformOrigin: "50% 100%" }, { rotation: 3, duration: end - at, ease: "none" }, at);
    const col = add(stage, "div", "col");
    const name = add(col, "div");
    fit(add(name, "p", "lead", `${Y.name}, your year in books`), 60);
    rise(name, at + 0.3);
    const year = add(col, "div", "", "", { marginTop: "36px" });
    fit(add(year, "p", "thin", Y.year), 460);
    rise(year, at + 0.5, { y: 90, d: 0.9 });
  },
});
