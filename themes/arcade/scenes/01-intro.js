// The title screen, waiting for a coin.
scene({
  id: "intro", title: "Opening", seconds: 5,
  build({ stage, tl, at, end, Y }) {
    const col = add(stage, "div", "col");
    show(tl, add(col, "p", "head", "PLAYER 1", { color: C.cyan }), at + 0.2);
    const name = add(col, "div", "", "", { marginTop: "18px" });
    title(name, Y.name, 130, C.white, C.pink);
    slide(tl, name, at + 0.4);
    const year = add(col, "div", "", "", { marginTop: "34px" });
    title(year, String(Y.year), 188, C.yellow, C.pink);
    slide(tl, year, at + 0.8, 1080);
    const coin = add(col, "p", "head", "INSERT BOOK", { color: C.green, marginTop: "90px" });
    show(tl, coin, at + 1.5);
    blink(tl, coin, at + 2, end);
    const art = canvasSvg(stage);
    INVADERS.forEach((rows, i) => {
      const g = svg(art, "g");
      sprite(g, rows, 14, NEON[i * 2], 130 + i * 270, 1060);
      show(tl, g, at + 1.2 + i * 0.2);
      tl.fromTo(g, { y: 0 }, { y: 28, duration: 0.5, repeat: 7, yoyo: true, ease: jump(2) }, at + 1.2);
    });
  },
});
