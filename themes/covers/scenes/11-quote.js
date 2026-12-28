// The reader's own highlight in the colors of its book.
scene({
  id: "quote", title: "Highlight", seconds: 7, show: (Y) => Y.quote, art: (Y) => Y.quote.cover,
  build({ stage, tl, at, rise, Y }) {
    const { text, title, author, cover: id } = Y.quote;
    ground(stage, tl, at, id);
    const col = add(stage, "div", "col");
    rise(add(col, "p", "lead", "You highlighted"), at + 0.3);
    const quote = add(col, "p", "", "", { marginTop: "44px", fontSize: `${text.length < 90 ? 92 : 70}px`, fontWeight: 300, letterSpacing: "-0.04em", lineHeight: 1.12, textWrap: "balance" });
    const parts = `“${text}”`.split(/\s+/);
    parts.forEach((word, i) => tl.fromTo(add(quote, "span", "", word, { display: "inline-block", marginRight: "0.24em" }), { opacity: 0.15 }, { opacity: 1, duration: 0.4, ease: "none" }, at + 0.5 + (i * 2.8) / parts.length));
    const source = add(col, "div", "", "", { marginTop: "60px", display: "flex", gap: "32px", alignItems: "center" });
    cover(source, id, 150);
    const by = add(source, "div", "", "", { minWidth: 0 });
    add(by, "p", "two", title, { fontSize: "46px", fontWeight: 500, letterSpacing: "-0.025em", lineHeight: 1.1, paddingBottom: "4px" });
    add(by, "p", "one small", author, { fontWeight: 400 });
    rise(source, at + 0.8);
  },
});
