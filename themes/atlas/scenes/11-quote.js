// The reader's own highlight, set like an inscription between two rules.
scene({
  id: "quote", title: "Highlight", seconds: 7, show: (Y) => Y.quote,
  build({ stage, tl, at, rise, Y }) {
    const { text, title, author, cover: id } = Y.quote, map = canvasSvg(stage);
    ink(tl, map, through([[120, 352], [440, 352]]), at + 0.1, 0.6);
    ink(tl, map, through([[888, 352], [568, 352]]), at + 0.1, 0.6);
    twinkle(tl, star(map, 504, 352, 44, C.gold), at + 0.3);
    const col = add(stage, "div", "col", "", { top: "430px" });
    const quote = add(col, "p", "", "", { fontSize: `${text.length < 90 ? 92 : 68}px`, lineHeight: 1.14, letterSpacing: "-0.01em" });
    const parts = `“${text}”`.split(/\s+/);
    parts.forEach((word, i) => {
      const el = add(quote, "span", "", word, { display: "inline-block", marginRight: "0.24em" });
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none" }, at + 0.5 + (i * 2.6) / parts.length);
    });
    const source = add(col, "div", "", "", { marginTop: "56px", display: "flex", gap: "34px", alignItems: "center", paddingLeft: "7px" });
    cover(source, id, 120);
    const by = add(source, "div", "", "", { minWidth: 0 });
    add(by, "p", "one", title, { fontSize: "50px", lineHeight: 1.15 });
    add(by, "p", "one small gold", author);
    rise(source, at + 1.6);
  },
});
