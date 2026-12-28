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
const TYPE_NAMES = { ebook: "Ebooks", audiobook: "Audiobooks", comic: "Comics", magazine: "Magazines" };
const isActive = (video) => !["done", "failed"].includes(video.status);

/** Whether this browser can hand a video to other apps. Only on https and localhost, and not in Firefox. */
const canShareVideo = Boolean(navigator.canShare?.({ files: [new File([""], "video.mp4", { type: "video/mp4" })] }));
/** Chrome refuses to share more. */
const MAX_SHARED = 50 * 1024 ** 2;

/**
 * Browsers only open the share sheet right after a click, and loading a video takes longer. So the newest one is loaded
 * ahead of time, and then Share sends the video itself. For every other video it sends a link.
 */
let ahead = { id: null, file: null };
/** What the share note of each video says, by video, because a list that is redrawn starts over. */
const shareNotes = new Map();
const canSendFile = (video) => ahead.id === video.id && ahead.file !== null;
const FILE_NOTE = "Share sends the video itself. Once you post it, OrbitWrapped can't take it back.";

async function loadAhead(videos) {
  const newest = videos.find((v) => v.status === "done");
  if (!newest || newest.id === ahead.id || !info.sharing || !canShareVideo || navigator.connection?.saveData) return;
  ahead = { id: newest.id, file: null };
  if (!newest.size || newest.size > MAX_SHARED) return;
  const response = await fetch(`/api/videos/${newest.id}/file`).catch(() => null);
  if (!response?.ok) return;
  const file = new File([await response.blob()], `orbitwrapped-${newest.year}.mp4`, { type: "video/mp4" });
  if (ahead.id !== newest.id) return;
  ahead.file = file;
  const note = document.getElementById(`share-${newest.id}`);
  if (note && !shareNotes.has(newest.id)) note.textContent = FILE_NOTE;
}

async function copy(text, field) {
  // Browsers only allow the clipboard on https and localhost.
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  field.focus();
  field.select();
  if (!document.execCommand("copy")) throw new Error("Copying isn't allowed");
}

/** One click: the video itself if it is loaded, or else its link, which goes to the clipboard where there is no share sheet. */
async function share(video, path, reload) {
  const say = (text) => {
    shareNotes.set(video.id, text);
    const note = document.getElementById(`share-${video.id}`);
    if (note) note.textContent = text;
  };
  if (canSendFile(video)) {
    try {
      await navigator.share({ files: [ahead.file] });
      // Counts it as exported in the admin console.
      void fetch(`${path}/file?download`, { method: "HEAD" });
      return;
    } catch (problem) {
      // Closing the share sheet is no problem. Anything else is, and then the link still works.
      if (problem.name === "AbortError") return;
    }
  }
  const { url } = video.share ?? (await api("POST", `${path}/share`)).share;
  // Not awaited: the browser only opens the share sheet for a short time after the click.
  const drawn = video.share ? Promise.resolve() : reload();
  try {
    if (!navigator.share) throw new Error("There is no share sheet");
    await navigator.share({ url });
    await drawn;
  } catch (problem) {
    await drawn;
    if (problem.name === "AbortError") return;
    await copy(url, document.getElementById(`link-${video.id}`)).then(() => say("Link copied. Paste it wherever you like."), () => say("Copy the link below to share it."));
  }
}

/** Videos whose "More info" is open, because a list that is redrawn starts over. */
const openInfo = new Set();
const pairs = (className, entries) => el("dl", { className }, ...entries.map(([label, value]) => el("div", {}, el("dt", { textContent: label }), el("dd", { textContent: value }))));

/** The theme and music of a video, and everything else that was chosen under "More info". Admins only get the number of someone else's hidden books and left-out libraries. */
function optionRows({ id, name, nameInVideo = name, options }) {
  if (!options) return [];
  const { theme, music, details } = options;
  const rows = [pairs("look", [["Theme", theme], ["Music", music ?? "No music"]])];
  if (!details) return rows;
  const list = (value) => (Array.isArray(value) ? value.join(", ") : String(value || "")) || "None";
  const { hiddenScenes, hiddenBooks, leftOut } = details;
  const info = el("details", { open: openInfo.has(id) }, el("summary", { textContent: "More info" }), pairs("info", [
    ["Name in the video", nameInVideo],
    ["Hidden scenes", list(hiddenScenes)],
    ["Hidden books", list(hiddenBooks)],
    ...(leftOut ? [["Left-out book types", list(leftOut.types.map((type) => TYPE_NAMES[type]))], ["Left-out libraries", list(leftOut.libraries)]] : []),
  ]));
  info.addEventListener("toggle", () => (info.open ? openInfo.add(id) : openInfo.delete(id)));
  return [...rows, info];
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
  row.append(el("strong", { textContent: `${video.name}, ${video.year}` }), ...optionRows(video));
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
    const own = info.sharing && video.visible === undefined;
    row.append(
      text(`${video.inRun && video.visible === undefined ? "Your admin created this for you. " : "Ready. "}Kept until ${day(video.deletedAt)}.`),
      el("div", { className: "row" },
        ...(own ? [button("Share", () => share(video, path, reload))] : []),
        el("a", { className: "quiet", href: `${path}/file?download`, textContent: "Download" }),
        el("a", { className: "quiet", href: `${path}/file`, target: "_blank", textContent: "Watch" }),
        ...(video.share ? [button("Turn off link", change("DELETE", "/share"))] : info.sharing ? [button("Create share link", change("POST", "/share"))] : []),
        remove("Delete", video.share ? "Delete this video? Its share link stops working too." : "Delete this video?"),
      ),
      ...(own ? [el("small", { id: `share-${video.id}`, role: "status", textContent: shareNotes.get(video.id) ?? (canSendFile(video) ? FILE_NOTE : "") })] : []),
    );
    if (info.sharedDownloads && (info.sharing || video.share)) {
      const box = el("input", { type: "checkbox", checked: video.hideDownload });
      box.addEventListener("change", () => {
        box.disabled = true;
        api("PUT", `${path}/share`, { hideDownload: box.checked }).then(reload).catch((problem) => {
          Object.assign(box, { checked: !box.checked, disabled: false });
          error.textContent = problem.message;
        });
      });
      row.append(el("label", { className: "check" }, box, el("span", { textContent: "Hide the Download button on the shared page" })));
    }
    if (video.share) {
      const link = el("input", { id: `link-${video.id}`, value: video.share.url, readOnly: true, ariaLabel: "Share link" });
      link.addEventListener("focus", () => link.select());
      row.append(el("div", { className: "link" }, link, button("Copy", async (node) => {
        await copy(link.value, link);
        node.textContent = "Copied";
      })), text(`Anyone with this link can watch${info.sharedDownloads && !video.hideDownload ? " and download" : ""}, until ${day(video.share.expiresAt)}.`));
    }
  }
  row.append(error);
  return row;
}
