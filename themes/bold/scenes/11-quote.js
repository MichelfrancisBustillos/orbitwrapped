// The reader's own highlight, marked again word by word.
scene({
  id: "quote", title: "Highlight", seconds: 7, ground: "#FFF6E3", show: (Y) => Y.quote,
  build({ stage, tl, at, rise, Y }) {
    paint(stage, C.paper);
    const { text, title, author, cover: id } = Y.quote;
    const col = add(stage, "div", "col");
    slam(tl, col, "You highlighted", at + 0.05, { max: 76 });
    const quote = add(col, "p", "", "", { marginTop: "56px", fontSize: `${text.length < 90 ? 78 : 62}px`, fontWeight: 800, letterSpacing: "-0.025em", lineHeight: 1.18 });
    const parts = `“${text}”`.split(/\s+/), step = 2.4 / parts.length;
    parts.forEach((word, i) => {
      const box = add(quote, "span", "", "", { position: "relative", display: "inline-block", marginRight: "0.24em" });
      // Reaches over the space, so the marks join into one stroke.
      const mark = add(box, "span", "", "", { position: "absolute", left: "-0.06em", right: i < parts.length - 1 ? "-0.3em" : "-0.06em", top: "0.06em", bottom: "0.04em", background: C.lemon });
      const letters = add(box, "span", "", word, { position: "relative", display: "inline-block" });
      const t = at + 0.35 + i * step;
      tl.fromTo(letters, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.25, ease: "power3.out" }, t);
      tl.fromTo(mark, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: Math.max(0.1, step), ease: "none" }, t + 0.5);
    });
    const source = add(col, "div", "", "", { marginTop: "52px", display: "flex", gap: "28px", alignItems: "center" });
    cover(source, id, 120);
    const by = add(source, "div", "", "", { minWidth: 0 });
    add(by, "p", "one", title, { fontSize: "42px", fontWeight: 900, letterSpacing: "-0.02em" });
    add(by, "p", "one small", author);
    rise(source, at + 1.2);
  },
});
