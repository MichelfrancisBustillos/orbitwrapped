// Starts the video. In a preview, the player outside this page's sandbox then says which moment to show.
buildVideo().then(() => {
  if (parent === window) return;
  const timeline = window.__timelines.orbitwrapped, total = Number(document.querySelector("#root").dataset.duration), audio = document.querySelector("audio");
  const clips = [...document.querySelectorAll(".clip")].map((el) => ({ el, start: Number(el.dataset.start), end: Number(el.dataset.start) + Number(el.dataset.duration) }));
  addEventListener("message", ({ source, data }) => {
    if (source !== parent || typeof data !== "number") return;
    timeline.time(data);
    for (const { el, start, end } of clips) el.style.visibility = data >= start && data < end ? "visible" : "hidden";
  });
  parent.postMessage({ total, fadeIn: Number(audio?.dataset.fadeIn), fadeOut: Number(audio?.dataset.fadeOut), music: audio !== null }, "*");
});
