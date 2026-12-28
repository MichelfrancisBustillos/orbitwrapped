// The reader's own highlight in an open book. The marker runs over it as you read.
scene({
  id: "quote", title: "Highlight", seconds: 7, show: (Y) => Y.quote,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), { text, title, author, cover: id } = Y.quote;
    rise(add(body, "p", "col head", "You highlighted", { top: "284px" }), at + 0.2);
    const page = (left, width, shadow) => add(body, "div", "", "", { position: "absolute", left: `${left}px`, top: "400px", width: `${width}px`, height: `${BOARD - 412}px`, background: `linear-gradient(${shadow}deg, rgba(60,35,10,.42), transparent 13%), ${C.page}`, borderRadius: "6px", boxShadow: `0 12px 0 -2px #D9C9A4, 0 12px 0 6px ${SPINES[0]}` });
    const lines = page(-20, 96, -90);
    for (let y = 60; y < 760; y += 42) add(lines, "div", "", "", { position: "absolute", left: 0, top: `${y}px`, width: "52px", height: "8px", background: "#C8B68F" });
    const sheet = page(76, 876, 90);
    const inner = add(sheet, "div", "", "", { position: "absolute", left: "64px", top: "44px", width: "740px", color: C.ink });
    const quote = add(add(inner, "p", "serif", "", { fontSize: `${text.length < 90 ? 92 : 70}px`, lineHeight: 1.18, textWrap: "balance" }), "span", "", `“${text}”`, { backgroundImage: "linear-gradient(#FFD84D, #FFD84D)", backgroundRepeat: "no-repeat", backgroundPosition: "0 0" });
    tl.fromTo(quote, { backgroundSize: "0% 100%" }, { backgroundSize: "100% 100%", duration: 2.8, ease: "none" }, at + 1);
    const source = add(inner, "div", "", "", { marginTop: "36px", display: "flex", gap: "30px", alignItems: "center" });
    cover(source, id, 118);
    const by = add(source, "div", "", "", { minWidth: 0 });
    add(by, "p", "serif two", title, { fontSize: "46px", paddingBottom: "4px" });
    add(by, "p", "small one", author);
    rise(source, at + 1.2);
  },
});
