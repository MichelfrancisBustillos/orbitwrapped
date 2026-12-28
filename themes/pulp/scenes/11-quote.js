// The reader's own highlight on a torn page.
scene({
  id: "quote", title: "Highlight", seconds: 7, ground: "#1A8A86", show: (Y) => Y.quote,
  build({ stage, tl, at, rise, Y }) {
    const strip = jacket(stage, this.ground, C.paper), { text, title, author, cover: id } = Y.quote;
    dots(stage, C.ink, { left: 0, top: "900px", width: "1080px", height: "1020px" }, "linear-gradient(transparent, #000)");
    strip();
    shout(tl, add(stage, "div", "col", "", { top: "284px" }), "You highlighted…", at + 0.1, { cls: "loud", max: 120, color: C.yellow, turn: -1.5 });
    const page = add(stage, "div", "", "", { position: "absolute", left: "76px", top: "424px", width: "858px", padding: "46px 46px 70px 44px", background: C.paper, color: C.ink });
    const quote = add(page, "p", "", "", { fontSize: `${text.length < 90 ? 80 : 60}px`, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.14, textWrap: "balance" });
    const parts = `“${text}”`.split(/\s+/);
    parts.forEach((word, i) => tl.fromTo(add(quote, "span", "", word, { display: "inline-block", marginRight: "0.24em" }), { opacity: 0, scale: 1.3 }, { opacity: 1, scale: 1, duration: 0.18, ease: "power2.in" }, at + 0.6 + (i * 2.6) / parts.length));
    const source = add(page, "div", "", "", { marginTop: "38px", display: "flex", gap: "34px", alignItems: "center" });
    cover(source, id, 118);
    const by = add(source, "div", "", "", { minWidth: 0 });
    add(by, "p", "tall two", title, { fontSize: "42px", lineHeight: 1.2 });
    add(by, "p", "one small", author, { color: C.red });
    rise(source, at + 0.9);
    // Torn along the bottom.
    const rand = seeded(text.length), w = 858, h = page.offsetHeight;
    page.style.clipPath = `polygon(0 0, ${w}px 0, ${Array.from({ length: 27 }, (_, i) => `${w - (i * w) / 26}px ${h - rand() * 24}px`).join(", ")})`;
    tl.fromTo(page, { y: 1500, rotation: 8 }, { y: 0, rotation: -1.2, duration: 0.5, ease: "power3.out" }, at + 0.15);
  },
});
