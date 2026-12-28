// The top author, with their books as extra lives.
scene({
  id: "authors", title: "Top authors", seconds: 5.5, show: (Y) => Y.topAuthors.length > 0,
  build({ stage, tl, at, Y }) {
    const col = add(stage, "div", "col"), [top, ...rest] = Y.topAuthors, parts = top.name.split(" "), last = parts.pop();
    show(tl, fit(add(col, "p", "lead", authorLead(top)), 32), at + 0.2);
    const names = [parts.join(" "), last].filter(Boolean).map((text) => add(col, "p", "", text, { color: C.yellow }));
    fitAll(names, 104, 756).forEach((el, i) => {
      Object.assign(el.style, { display: "block", lineHeight: 1.3, marginTop: i ? 0 : "14px", textShadow: `${parseFloat(el.style.fontSize) / 13}px ${parseFloat(el.style.fontSize) / 13}px 0 ${C.pink}` });
      slide(tl, el, at + 0.5 + i * 0.25, i ? 1080 : -1000);
    });
    show(tl, fit(add(col, "p", "lead", authorTotal(top), { color: C.green, marginTop: "16px" }), 32), at + 1);
    const lives = top.covers.slice(0, 4);
    lives.forEach((id, i) => {
      const el = cover(stage, id, 148, { position: "absolute", left: `${120 + i * 172}px`, top: "712px" });
      show(tl, el, at + 1.2 + i * 0.2);
      tl.fromTo(el, { y: -32 }, { y: 0, duration: 0.2, ease: jump(3) }, at + 1.2 + i * 0.2);
    });
    const list = add(stage, "div", "col", "", { top: `${lives.length ? 972 : 740}px` });
    rest.slice(0, 4).forEach((author, i) => {
      const line = add(list, "p", "small row", "", { lineHeight: "64px" });
      add(line, "span", "one", author.name);
      add(line, "span", "", duration(author.seconds), { flex: "none", color: C.cyan });
      show(tl, line, at + 2 + i * 0.2);
    });
  },
});
