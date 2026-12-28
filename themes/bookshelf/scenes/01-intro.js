// The year as four fat books on an empty shelf.
scene({
  id: "intro", title: "Opening", seconds: 5,
  build({ stage, tl, at, rise, Y }) {
    const col = add(stage, "div", "col");
    fit(add(col, "p", "serif", Y.name), 200);
    rise(col, at + 0.2);
    rise(add(col, "p", "lead", "A year on the shelf.", { fontSize: "54px", marginTop: "10px" }), at + 0.5);
    String(Y.year).split("").forEach((digit, i) => {
      const height = [600, 540, 630, 570][i], color = [SPINES[0], SPINES[2], SPINES[5], SPINES[4]][i];
      const book = add(stage, "div", "", "", { position: "absolute", left: `${126 + i * 188}px`, top: `${BOARD - height}px`, width: "182px", height: `${height}px`, borderRadius: "10px 10px 2px 2px", display: "grid", placeItems: "center", color: isPale(color) ? C.ink : C.cream, background: `linear-gradient(90deg, rgba(0,0,0,.3), rgba(255,255,255,.18) 18%, transparent 40%, rgba(0,0,0,.32)), linear-gradient(transparent 46px, ${C.brass} 46px 54px, transparent 54px 66px, ${C.brass} 66px 69px, transparent 69px calc(100% - 69px), ${C.brass} calc(100% - 69px) calc(100% - 66px), transparent calc(100% - 66px) calc(100% - 54px), ${C.brass} calc(100% - 54px) calc(100% - 46px), transparent calc(100% - 46px)), ${color}` });
      add(book, "p", "serif", digit, { fontSize: "270px", lineHeight: 1 });
      tl.fromTo(book, { y: -1300 }, { y: 0, duration: 0.55, ease: "power2.in" }, at + 0.5 + i * 0.22);
      tl.fromTo(book, { rotation: 0, transformOrigin: "100% 100%" }, { rotation: 2.2, duration: 0.09, yoyo: true, repeat: 1, ease: "power1.out" }, at + 1.05 + i * 0.22);
    });
  },
});
