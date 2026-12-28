// The reader's own highlight, posted like a service notice.
scene({
  id: "quote", title: "Highlight", seconds: 7, show: (Y) => Y.quote,
  build({ stage, tl, at, rise, Y }) {
    const body = arrive(stage, tl, at), { text, title, author, cover: id } = Y.quote;
    const notice = add(body, "div", "", "", { position: "absolute", left: "72px", top: "270px", width: "864px", background: "#fff", border: `8px solid ${C.ink}`, borderRadius: "8px", padding: "0 40px 44px", overflow: "hidden" });
    add(notice, "p", "lead", "You highlighted", { background: C.yellow, margin: "0 -40px", padding: "22px 40px", fontWeight: 800, borderBottom: `8px solid ${C.ink}` });
    const quote = add(notice, "p", "", "", { marginTop: "36px", fontSize: `${text.length < 90 ? 82 : 60}px`, fontWeight: 700, letterSpacing: "-0.035em", lineHeight: 1.12, textWrap: "balance" });
    const parts = `“${text}”`.split(/\s+/);
    parts.forEach((word, i) => tl.fromTo(add(quote, "span", "", word, { display: "inline-block", marginRight: "0.24em" }), { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: 0.3, ease: "power2.out" }, at + 0.5 + (i * 2.6) / parts.length));
    const source = add(notice, "div", "", "", { marginTop: "44px", display: "flex", gap: "32px", alignItems: "center" });
    cover(source, id, 112, { margin: "6px" });
    const by = add(source, "div", "", "", { minWidth: 0 });
    add(by, "p", "two", title, { fontSize: "42px", fontWeight: 800, letterSpacing: "-0.025em", lineHeight: 1.1 });
    add(by, "p", "one small", author, { fontWeight: 500, marginTop: "4px" });
    rise(source, at + 0.8);
  },
});
