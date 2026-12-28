// The reader's own highlight, written on the lines of an index card.
scene({
  id: "quote", title: "Highlight", seconds: 7, show: (Y) => Y.quote,
  build({ stage, tl, at, rise, Y }) {
    const body = card(stage, tl, at, C.buff), { text, title, author, cover: id } = Y.quote, short = text.length < 90, line = short ? 108 : 84;
    add(body, "p", "col lead", "You highlighted", { top: "300px" });
    rule(body, 376, C.red);
    for (let y = 376 + line; y < 1390; y += line) rule(body, y);
    const quote = add(body, "p", "col typed", "", { top: `${376 + (short ? 16 : 13)}px`, fontSize: `${short ? 76 : 58}px`, lineHeight: `${line}px`, textWrap: "balance" });
    const parts = `“${text}”`.split(/\s+/);
    parts.forEach((word, i) => {
      const el = add(quote, "span", "", word, { display: "inline-block", marginRight: "0.24em" });
      tl.fromTo(el, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 -5% 0 0)", duration: Math.max(0.12, 2.6 / parts.length), ease: "none" }, at + 0.6 + (i * 2.6) / parts.length);
    });
    // The source sits on its own slip, so the lines never run through it.
    const lines = Math.ceil(quote.offsetHeight / line);
    const source = add(body, "div", "", "", { position: "absolute", left: "96px", top: `${376 + lines * line + 22}px`, width: "816px", padding: "20px 24px", background: C.blue, display: "flex", gap: "30px", alignItems: "center", boxShadow: "0 3px 10px rgba(38,20,10,.35)" });
    cover(source, id, 104);
    const by = add(source, "div", "", "", { minWidth: 0 });
    add(by, "p", "one", title, { fontSize: "50px", lineHeight: 1.15 });
    add(by, "p", "one small red", author);
    tl.fromTo(source, { x: 1100, rotation: 3 }, { x: 0, rotation: -0.8, duration: 0.6, ease: "power3.out" }, at + 2);
  },
});
