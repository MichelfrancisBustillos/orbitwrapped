// A line the reader highlighted.
scene({
  id: "quote", title: "Highlight", seconds: 7, show: (Y) => Y.quote,
  build({ stage, tl, at, rise, Y }) {
    const { text, title, author, cover: id } = Y.quote;
    rise(add(stage, "p", "lead gold", "A line you kept", { position: "absolute", left: "120px", top: "300px" }), at);
    const size = text.length < 90 ? 72 : 60;
    const column = add(stage, "div", "", "", { position: "absolute", left: "120px", top: "400px", width: "740px" });
    const quote = add(column, "p", "", "", { fontSize: `${size}px`, fontWeight: 600, lineHeight: 1.22 });
    const words = `“${text}”`.split(/\s+/).map((word) => { const w = add(quote, "span", "", word); quote.append(" "); return w; });
    tl.fromTo(words, { opacity: 0.08 }, { opacity: 1, duration: 0.3, stagger: 2.2 / words.length, ease: "none" }, at + 0.3);
    const source = add(column, "div", "", "", { marginTop: "56px", display: "flex", gap: "28px", alignItems: "center" });
    cover(source, id, 120, { flex: "none" });
    const by = add(source, "div", "", "", { minWidth: 0 });
    add(by, "p", "one", title, { fontSize: "40px", fontWeight: 700 });
    add(by, "p", "one small dim", author);
    rise(source, at + 1.2);
  },
});
