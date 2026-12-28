// Shared by the main page and the admin page. Each page defines signedOut(message).
const $ = (selector) => document.querySelector(selector);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function api(method, path, body) {
  const file = body instanceof File;
  const response = await fetch(path, { method, body: file ? body : body && JSON.stringify(body) }).catch(() => {
    throw new Error("Can't reach OrbitWrapped. Check your connection.");
  });
  const data = await response.json().catch(() => ({ error: "OrbitWrapped gave an unreadable answer." }));
  if (response.ok) return data;
  if (response.status === 401) signedOut(data.error);
  throw Object.assign(new Error(data.error), { status: response.status });
}

const day = (time) => new Date(time).toLocaleDateString(undefined, { month: "long", day: "numeric" });
/** The track that suits the chosen theme best. A theme from someone else may not name one. */
const recommendedTrack = () => info.themes.find((t) => t.id === $("#theme").value).music;
const trackOption = (t) => el("option", { value: t.file, textContent: `${t.title}${t.artist ? `, by ${t.artist}` : ""}${t.file === recommendedTrack() ? " (Recommended)" : ""}` });
const isActive = (video) => !["done", "failed"].includes(video.status);

/** Whether this browser can hand a video to other apps. Only on https and localhost, and not in Firefox. */
const canShareVideo = Boolean(navigator.canShare?.({ files: [new File([""], "video.mp4", { type: "video/mp4" })] }));

/** Share buttons by video, so that redrawing the list doesn't lose a video that is already loaded. */
const shareControls = new Map();

/** Browsers only open the share sheet right after a tap, and loading takes longer. So one tap loads the video and the next opens the sheet. */
function shareControl(video, path) {
  if (shareControls.has(video.id)) return shareControls.get(video.id);
  const button = el("button", { className: "quiet", textContent: "Share" });
  const note = el("small", { role: "status" });
  let file = null;
  const load = async () => {
    button.disabled = true;
    button.textContent = "Getting it ready…";
    note.textContent = "";
    try {
      // "download" counts it as exported in the admin console.
      const response = await fetch(`${path}/file?download`);
      if (!response.ok) throw new Error(`The video answered ${response.status}`);
      file = new File([await response.blob()], `orbitwrapped-${video.year}.mp4`, { type: "video/mp4" });
      note.textContent = "Once you post it, OrbitWrapped can't take it back.";
    } catch {
      note.textContent = "The video couldn't be loaded. Try again.";
    }
    button.textContent = file ? "Choose an app" : "Share";
    button.disabled = false;
  };
  const open = async () => {
    try {
      await navigator.share({ files: [file] });
    } catch (problem) {
      // Closing the share sheet is no problem.
      if (problem.name !== "AbortError") note.textContent = "This browser couldn't share the video. Download it and post it from the app instead.";
    }
  };
  button.addEventListener("click", () => (file ? open() : load()));
  const control = { button, note };
  shareControls.set(video.id, control);
  return control;
}

/** One video with its progress and buttons. `reload` runs after a change. */
function videoRow(video, reload) {
  const row = el("li"), path = `/api/videos/${video.id}`, error = el("p", { className: "error", role: "alert" });
  const button = (label, action) => {
    const node = el("button", { className: "quiet", textContent: label });
    node.addEventListener("click", () => action(node).catch((problem) => (error.textContent = problem.message)));
    return node;
  };
  const change = (method, tail = "") => async () => {
    await api(method, path + tail);
    await reload();
  };
  const remove = (label, question) => button(label, async () => {
    if (confirm(question)) await change("DELETE")();
  });
  const text = (textContent) => el("small", { textContent });
  row.append(el("strong", { textContent: `${video.name}, ${video.year}` }));
  if (video.status === "preparing") {
    row.append(text("Waiting to collect their reading"), remove("Cancel", "Cancel this video?"));
  } else if (video.status === "queued") {
    row.append(text(video.ahead ? `Waiting for ${video.ahead} other video${video.ahead === 1 ? "" : "s"}` : "Starting soon"), remove("Cancel", "Cancel this video?"));
  } else if (video.status === "rendering") {
    row.append(el("progress", { max: 100, value: video.progress, ariaLabel: "Progress" }), text(`Creating the video, ${video.progress}%. You can close this page.`), remove("Cancel", "Cancel this video?"));
  } else if (video.status === "failed") {
    row.append(text(video.problem ?? "This video couldn't be created. Try again, or check the app's log."), button("Remove", change("DELETE")));
  } else if (video.visible === false) {
    row.append(text("Ready in their own list of videos."));
  } else {
    // Admins see `visible`. Whether to post someone's reading is up to that person.
    const sharing = canShareVideo && video.visible === undefined ? shareControl(video, path) : null;
    row.append(
      text(`${video.inRun && video.visible === undefined ? "Your admin created this for you. " : "Ready. "}Kept until ${day(video.deletedAt)}.`),
      el("div", { className: "row" },
        ...(sharing ? [sharing.button] : []),
        el("a", { className: "quiet", href: `${path}/file?download`, textContent: "Download" }),
        el("a", { className: "quiet", href: `${path}/file`, target: "_blank", textContent: "Watch" }),
        video.share ? button("Turn off link", change("DELETE", "/share")) : button("Create share link", change("POST", "/share")),
        remove("Delete", video.share ? "Delete this video? Its share link stops working too." : "Delete this video?"),
      ),
      ...(sharing ? [sharing.note] : []),
    );
    if (video.share) {
      const link = el("input", { value: video.share.url, readOnly: true, ariaLabel: "Share link" });
      link.addEventListener("focus", () => link.select());
      row.append(el("div", { className: "link" }, link, button("Copy", async (node) => {
        link.focus();
        // Browsers only allow the clipboard on https and localhost.
        if (navigator.clipboard) await navigator.clipboard.writeText(link.value);
        else document.execCommand("copy");
        node.textContent = "Copied";
      })), text(`Anyone with this link can watch and download, until ${day(video.share.expiresAt)}.`));
    }
  }
  row.append(error);
  return row;
}
