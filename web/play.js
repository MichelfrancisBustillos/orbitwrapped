// Plays a built video in the browser. The renderer steps the same timeline frame by frame, so both show the same picture.
// Themes can come from anyone, so the video sits in a sandbox. This page only tells it which moment to show, and plays the music.
const frame = document.getElementById("video"), toggle = document.getElementById("toggle"), seek = document.getElementById("seek"), time = document.getElementById("time");
// More than this, and a change of scene looks off the beat.
const MAX_DRIFT = 0.05;

const fitFrame = () => (frame.style.transform = `scale(${innerWidth / 1080})`);
addEventListener("resize", fitFrame);
fitFrame();

function start({ total, fadeIn, fadeOut, music }) {
  const audio = music ? new Audio("assets/music.m4a") : null;
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  let now = 0, playing = false, last = 0;

  function show() {
    // The very end still belongs to the last scene.
    frame.contentWindow.postMessage(Math.min(now, total - 0.01), "*");
    if (audio) audio.volume = Math.max(0, Math.min(1, now / fadeIn, (total - now) / fadeOut));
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

addEventListener("message", function ready({ source, data }) {
  // The theme shares a page with what sends this, so nothing but numbers is taken from it.
  if (source !== frame.contentWindow || !(data?.total > 0)) return;
  removeEventListener("message", ready);
  start({ total: Number(data.total), fadeIn: Number(data.fadeIn) || 1, fadeOut: Number(data.fadeOut) || 1, music: data.music === true });
});
// Loaded only now, so its message can't come before this page listens.
frame.src = "index.html";
