// The reader's own highlight, spoken in a text box.
scene({
  id: "quote", title: "Highlight", seconds: 7, show: (Y) => Y.quote,
  build({ stage, tl, at, end, Y }) {
    const { text, title: name, author, cover: id } = Y.quote;
    show(tl, add(stage, "p", "col head", "You highlighted", { color: C.yellow }), at + 0.2);
    const box = add(stage, "div", "", "", { position: "absolute", left: "96px", top: "384px", width: "816px", padding: "40px 36px 44px", border: `8px solid ${C.white}`, outline: `6px solid ${C.pink}`, background: "#101024" });
    show(tl, box, at + 0.4);
    type(tl, add(box, "p", "", "", { fontSize: `${text.length < 90 ? 42 : 33}px`, lineHeight: 1.5, textWrap: "balance" }), `“${text}”`, at + 0.7, 2.8);
    const more = sprite(svg(box, "svg", { width: 40, height: 24, style: "position:absolute;right:22px;bottom:14px" }), ["#######", ".#####.", "..###..", "...#..."], 5, C.yellow);
    show(tl, more, at + 3.6);
    blink(tl, more, at + 3.7, end);
    const source = add(stage, "div", "col", "", { top: `${384 + box.offsetHeight + 40}px`, display: "flex", gap: "28px", alignItems: "center" });
    cover(source, id, 118);
    const by = add(source, "div", "", "", { minWidth: 0 });
    add(by, "p", "lead two", name, { color: C.cyan });
    add(by, "p", "small one", author, { marginTop: "10px" });
    show(tl, source, at + 1);
  },
});
