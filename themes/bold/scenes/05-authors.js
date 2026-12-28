// The top author's name fills the frame, and keeps running past below.
scene({
  id: "authors", title: "Top authors", seconds: 5, ground: "#FFB0CF", show: (Y) => Y.topAuthors.length > 0,
  build({ stage, tl, at, rise, Y }) {
    paint(stage, C.pink);
    const [top, ...rest] = Y.topAuthors;
    const col = add(stage, "div", "col");
    rise(add(col, "p", "lead", top.books > 1 ? "You kept coming back to" : "You spent the most time with"), at + 0.05);
    const parts = top.name.split(" "), last = parts.pop();
    [parts.join(" "), last].filter(Boolean).forEach((text, i) => slam(tl, col, text, at + 0.25 + i * 0.16, { max: 210, style: { marginTop: "14px" } }));
    rise(add(col, "p", "lead", top.books ? `${duration(top.seconds)}, ${plural(top.books, "book")}` : duration(top.seconds), { marginTop: "26px" }), at + 0.8);
    if (top.covers.length) {
      const row = add(col, "div", "", "", { display: "flex", gap: "16px", marginTop: "26px" });
      top.covers.slice(0, 4).forEach((id, i) => tl.fromTo(cover(row, id, 116), { y: 260, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "back.out(1.4)" }, at + 1 + i * 0.09));
    }
    const list = add(col, "div", "", "", { marginTop: "22px" });
    rest.slice(0, 4).forEach((author, i) => {
      const line = add(list, "p", "small row", "", { borderTop: `4px solid ${C.ink}`, padding: "5px 0" });
      add(line, "span", "one", author.name);
      add(line, "span", "", duration(author.seconds), { flex: "none" });
      rise(line, at + 1.5 + i * 0.12, { y: 18, d: 0.35 });
    });
    strip(tl, stage, { at, seconds: 5, top: 1330, speed: -260, make: words(last, 420, C.tomato) });
  },
});
