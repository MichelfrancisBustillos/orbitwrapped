// Plays a built video in the browser. The renderer steps the same timeline frame by frame, so both show the same picture.
const frame = document.getElementById("video"), toggle = document.getElementById("toggle"), seek = document.getElementById("seek"), time = document.getElementById("time");
const MAX_DRIFT = 0.15;

const fitFrame = () => (frame.style.transform = `scale(${innerWidth / 1080})`);
addEventListener("resize", fitFrame);
fitFrame();

async function open() {
  if (frame.contentDocument?.readyState !== "complete" || frame.contentWindow.location.href === "about:blank") await new Promise((done) => frame.addEventListener("load", done, { once: true }));
  const page = frame.contentWindow, doc = frame.contentDocument;
  while (!page.__timelines?.orbitwrapped) await new Promise((done) => setTimeout(done, 30));
  const timeline = page.__timelines.orbitwrapped, audio = doc.querySelector("audio");
  const total = Number(doc.querySelector("#root").dataset.duration);
  const clips = [...doc.querySelectorAll(".clip")].map((el) => ({ el, start: Number(el.dataset.start), end: Number(el.dataset.start) + Number(el.dataset.duration) }));
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  let now = 0, playing = false, last = 0;

  function show() {
    // The very end still belongs to the last scene.
    const at = Math.min(now, total - 0.01);
    timeline.time(at);
    for (const { el, start, end } of clips) el.style.visibility = at >= start && at < end ? "visible" : "hidden";
    if (audio) audio.volume = Math.max(0, Math.min(1, now / Number(audio.dataset.fadeIn), (total - now) / Number(audio.dataset.fadeOut)));
    seek.value = now;
    time.textContent = `${clock(now)} / ${clock(total)}`;
  }
  function setPlaying(on) {
    playing = on;
    document.body.classList.toggle("playing", on);
    toggle.setAttribute("aria-label", on ? "Pause" : "Play");
    if (!on) return audio?.pause();
    if (now >= total) now = 0;
    last = performance.now();
    if (audio) {
      audio.currentTime = now;
      audio.play().catch(() => {});
    }
    requestAnimationFrame(tick);
  }
  function tick(stamp) {
    if (!playing) return;
    now = Math.min(total, now + Math.max(0, stamp - last) / 1000);
    last = stamp;
    // Sound that started late or stalled leads; the picture follows it.
    if (audio && !audio.paused && !audio.ended && Math.abs(audio.currentTime - now) > MAX_DRIFT) now = audio.currentTime;
    show();
    if (now >= total) setPlaying(false);
    else requestAnimationFrame(tick);
  }
  toggle.addEventListener("click", () => setPlaying(!playing));
  seek.max = total;
  seek.addEventListener("input", () => {
    now = Number(seek.value);
    if (audio) audio.currentTime = now;
    show();
  });
  show();
}
open();
