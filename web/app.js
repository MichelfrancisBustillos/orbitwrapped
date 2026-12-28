// --- Signing in ---
const signedOut = (message) => showSignIn(message);
const SSO_MESSAGES = {
  failed: "Single sign-on didn't work. Try again, or ask your admin to check the app's log.",
  unknown: "BookOrbit has no account with your username. Open BookOrbit once to create it, then sign in here again. Or paste a BookOrbit key.",
  renew: "BookOrbit no longer accepts your saved key. Paste a new one.",
};
let linking = null, servers = null;
const SERVER_MEMORY = "orbitwrapped:server";
/** Other servers need more explaining, and maybe a code. */
function fillServer() {
  const shown = servers !== null && linking === null;
  const typed = $("#server").value.trim().replace(/\/+$/, "");
  const other = shown && typed !== "" && typed !== servers.home;
  $("#server-row").hidden = $("#server").disabled = !shown;
  $("#server-help").hidden = !other;
  $("#code-row").hidden = $("#code").disabled = !(other && servers.needsCode);
}
$("#server").addEventListener("input", fillServer);
async function showSignIn(message = "") {
  $("#studio").hidden = $("#account").hidden = true;
  $("#sign-in").hidden = false;
  $("#sign-in-message").textContent = message;
  $("#key-form .error").textContent = "";
  const options = await api("GET", "/api/options");
  linking = options.linking;
  servers = options.servers;
  if (servers) $("#server").value ||= localStorage.getItem(SERVER_MEMORY) ?? servers.home;
  fillServer();
  $("#remember-row").hidden = !options.canRemember || linking !== null;
  $("#sso").hidden = options.sso === null || linking !== null;
  $("#sso a").textContent = `Sign in with ${options.sso}`;
  $("#linking").hidden = linking === null;
  $("#linking strong").textContent = linking;
  // When people don't need a key, using one is the exception. Single sign-on comes before a password.
  const optional = options.keyless && linking === null;
  $("#key-form").hidden = optional;
  $("#use-key").hidden = !optional;
  $("#password-form").hidden = !optional || options.sso !== null;
  $("#use-password").hidden = !optional || options.sso === null;
  $("#key-form .button").textContent = linking === null ? "Sign in" : "Link key";
}
$("#key-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("#key-form .button"), error = $("#key-form .error");
  button.disabled = true;
  error.textContent = "";
  try {
    const server = $("#server").disabled ? undefined : $("#server").value;
    await api("POST", "/api/session", { server, code: $("#code").disabled ? undefined : $("#code").value, key: $("#key").value, remember: $("#remember").checked, link: linking !== null });
    if (server) localStorage.setItem(SERVER_MEMORY, server);
    $("#key").value = "";
    await start();
  } catch (problem) {
    error.textContent = problem.message;
  }
  button.disabled = false;
});
$("#password-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("#password-form .button"), error = $("#password-form .error");
  button.disabled = true;
  error.textContent = "";
  try {
    await api("POST", "/api/session/password", { username: $("#username").value, password: $("#password").value });
    await start();
  } catch (problem) {
    error.textContent = problem.message;
  }
  $("#password").value = "";
  button.disabled = false;
});
/** Shows one of the two forms, and offers the other one. */
function swapForm(form, field) {
  for (const name of ["password", "key"]) {
    $(`#${name}-form`).hidden = name !== form;
    $(`#use-${name}`).hidden = name === form;
  }
  $(field).focus();
}
$("#use-password").addEventListener("click", () => swapForm("password", "#username"));
$("#use-key").addEventListener("click", () => swapForm("key", "#key"));
$("#cancel-linking").addEventListener("click", async () => {
  await api("DELETE", "/api/linking");
  location.reload();
});
$("#sign-out").addEventListener("click", async () => {
  await api("DELETE", "/api/session");
  location.reload();
});

// --- Settings ---
let info, books = [], hiddenBooks = new Set(), project = null, version = 0, timer, loadedYear = null;

const memory = () => `orbitwrapped:${info.user.id}:${$("#year").value}`;
const checked = (list) => [...document.querySelectorAll(`${list} input:checked`)].map((box) => box.value);
const settings = () => ({
  year: Number($("#year").value),
  name: $("#name").value,
  theme: $("#theme").value,
  music: $("#music").value || null,
  hiddenScenes: [...document.querySelectorAll("#scenes input:not(:checked)")].map((box) => box.value),
  hiddenBooks: [...hiddenBooks],
  leftOutTypes: checked("#types"),
  leftOutLibraries: checked("#libraries").map(Number),
});

const chosenTheme = () => info.themes.find((t) => t.id === $("#theme").value);
/** The track that suits the chosen theme. It changes with the theme until someone picks another one. */
let suggested = null;
const suggest = () => (suggested = chosenTheme().music ?? info.defaultTrack);
function fillMusic(chosen) {
  $("#music").replaceChildren(
    ...info.tracks.map(trackOption),
    ...(info.upload ? [el("option", { value: "upload", textContent: `Yours: ${info.upload}` })] : []),
    el("option", { value: "", textContent: "No music" }),
  );
  $("#music").value = chosen;
  if ($("#music").selectedIndex < 0) $("#music").value = suggest();
}
function fillScenes(hidden) {
  const { scenes } = chosenTheme();
  $("#scenes").replaceChildren(...scenes.map((s) => el("label", { className: "check" }, el("input", { type: "checkbox", value: s.id, checked: !hidden.includes(s.id) }), el("span", { textContent: s.title }))));
}
const TYPE_NAMES = { ebook: "Ebooks", audiobook: "Audiobooks", comic: "Comics", magazine: "Magazines" };
/** A list with a single entry is no choice, unless that entry is already left out. */
function fillLeftOut({ types, libraries, leftOut }) {
  const fill = (list, entries, chosen) => {
    $(list).replaceChildren(...entries.map(([id, name]) => el("label", { className: "check" }, el("input", { type: "checkbox", value: id, checked: chosen.includes(id) }), el("span", { textContent: name }))));
    return ($(`${list}-row`).hidden = entries.length < 2 && !checked(list).length);
  };
  const noTypes = fill("#types", types.map((id) => [id, TYPE_NAMES[id]]), leftOut.types);
  const noLibraries = fill("#libraries", libraries.map(({ id, name }) => [id, name]), leftOut.libraries);
  $("#left-out").hidden = noTypes && noLibraries;
  countLeftOut();
}
function countLeftOut() {
  const count = checked("#types").length + checked("#libraries").length;
  $("#left-out-count").textContent = count ? `(${count})` : "";
}
function fillBooks() {
  const search = $("#book-search").value.trim().toLowerCase();
  const found = books.filter((b) => `${b.title} ${b.author}`.toLowerCase().includes(search));
  $("#books").replaceChildren(...found.map((b) => {
    const box = el("input", { type: "checkbox", checked: hiddenBooks.has(b.id) });
    box.addEventListener("change", () => {
      box.checked ? hiddenBooks.add(b.id) : hiddenBooks.delete(b.id);
      countHidden();
    });
    return el("label", { className: "check" }, box, el("span", { textContent: b.title }, el("small", { textContent: b.author })));
  }));
  if (!found.length) $("#books").append(el("p", { className: "hint", textContent: "No books match." }));
}
const countHidden = () => ($("#hidden-count").textContent = hiddenBooks.size ? `(${hiddenBooks.size})` : "");

/** Fetches the chosen year, waiting while the server collects it, then fills in what was chosen last time. */
async function loadYear() {
  const mine = ++version;
  loadedYear = null;
  setProject(null);
  const year = $("#year").value;
  note(`Collecting your ${year} from BookOrbit. A full year can take a minute.`);
  let data;
  try {
    do {
      if (data) await wait(1500);
      data = await api("GET", `/api/years/${year}`);
      if (mine !== version) return;
    } while (data.state === "loading");
  } catch (problem) {
    if (mine === version) {
      const again = el("button", { type: "button", className: "button", textContent: "Try again" });
      again.addEventListener("click", loadYear);
      note("");
      $("#preview-note").append(problem.message, again);
    }
    return;
  }
  const saved = JSON.parse(localStorage.getItem(memory()) ?? "{}");
  books = data.books;
  hiddenBooks = new Set(data.hiddenBooks.filter((id) => books.some((b) => b.id === id)));
  $("#name").value = data.name;
  $("#book-search").value = "";
  $("#theme").value = info.themes.some((t) => t.id === saved.theme) ? saved.theme : info.themes[0].id;
  fillMusic(saved.music === null ? "" : (saved.music ?? suggest()));
  suggest();
  fillScenes(data.hiddenScenes);
  fillLeftOut(data);
  fillBooks();
  countHidden();
  if (data.empty) return note(`BookOrbit has no reading from ${year}. Choose another year.`);
  loadedYear = year;
  buildPreview();
}

// --- Preview ---
const note = (text) => ($("#preview-note").textContent = text);
function setProject(id) {
  project = id;
  updateRender();
}
async function buildPreview() {
  if (!loadedYear) return;
  clearTimeout(timer);
  const mine = ++version;
  setProject(null);
  note("Building your preview…");
  const { theme, music } = settings();
  localStorage.setItem(memory(), JSON.stringify({ theme, music }));
  try {
    const { id } = await api("POST", "/api/previews", settings());
    if (mine !== version) return;
    $("#phone iframe")?.remove();
    $("#phone").append(el("iframe", { src: `/preview/${id}/play.html`, title: "Preview", allow: "autoplay" }));
    note("");
    setProject(id);
  } catch (problem) {
    if (mine === version) note(problem.message);
  }
}
$("#settings").addEventListener("submit", (event) => event.preventDefault());
$("#settings").addEventListener("input", (event) => {
  if (["year", "upload", "book-search"].includes(event.target.id)) return;
  // The old preview no longer matches, so it can't be turned into a video.
  setProject(null);
  clearTimeout(timer);
  timer = setTimeout(buildPreview, 900);
});
$("#year").addEventListener("change", loadYear);
$("#theme").addEventListener("change", () => {
  fillScenes(settings().hiddenScenes);
  const follows = $("#music").value === suggested;
  suggest();
  if (follows) $("#music").value = suggested;
});
$("#left-out").addEventListener("change", countLeftOut);
$("#book-search").addEventListener("input", fillBooks);
$("#refresh").addEventListener("click", async () => {
  await api("POST", `/api/years/${$("#year").value}/refresh`);
  loadYear();
});
$("#upload").addEventListener("change", async ({ target }) => {
  const file = target.files[0], error = $("#music-error");
  target.value = "";
  if (!file) return;
  if (file.size > 25 * 1024 * 1024) return (error.textContent = "That file is over 25 MB.");
  error.textContent = "";
  $("#music").disabled = true;
  try {
    info.upload = (await api("PUT", `/api/music?name=${encodeURIComponent(file.name)}`, file)).name;
    fillMusic("upload");
    buildPreview();
  } catch (problem) {
    error.textContent = problem.message;
  }
  $("#music").disabled = false;
});

// --- Saved keys ---
$("#own-key").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("#own-key .button"), error = $("#own-key .error");
  button.disabled = true;
  error.textContent = "";
  try {
    await api("PUT", "/api/session/key", { key: $("#own-key-value").value });
    location.reload();
  } catch (problem) {
    error.textContent = problem.message;
  }
  button.disabled = false;
});
function fillAccess() {
  $("#admin-link").hidden = !info.admin;
  $("#own-key").hidden = !info.shared;
  $("#own-key-saved").hidden = !info.savesKeys;
  $("#access").hidden = !info.runs && !info.sso;
  $("#runs-row").hidden = !info.runs;
  $("#in-runs").checked = info.runs?.joined ?? false;
  $("#runs-help").textContent = info.runs?.addedByAdmin
    ? "An admin added you with a key they created, so they can watch and share those videos. Untick to leave and erase that key."
    : "Your admin can start a video for you, and it appears here. They can't watch it. Saves your key on this server, encrypted.";
  $("#sso-row").hidden = !info.sso;
  $("#sso-name").textContent = `Your key is saved, encrypted, for signing in with ${info.sso}.`;
}
$("#in-runs").addEventListener("change", async ({ target }) => {
  $("#access .error").textContent = "";
  target.disabled = true;
  try {
    await api("PUT", "/api/runs", { joined: target.checked });
    info.runs = { joined: target.checked, addedByAdmin: false };
  } catch (problem) {
    $("#access .error").textContent = problem.message;
  }
  fillAccess();
  target.disabled = false;
});
$("#unlink").addEventListener("click", async () => {
  if (!confirm("Erase your saved key and sign out? You also leave admin runs.")) return;
  try {
    await api("DELETE", "/api/link");
    location.reload();
  } catch (problem) {
    $("#access .error").textContent = problem.message;
  }
});

// --- Videos ---
let videos = [], polling = false, showing = "";
const active = () => videos.some(isActive);
const updateRender = () => ($("#render").disabled = !project || videos.some((v) => isActive(v) && !v.inRun));

$("#render").addEventListener("click", async () => {
  $("#render").disabled = true;
  $("#render-error").textContent = "";
  try {
    await api("POST", "/api/videos", { project });
    await loadVideos();
    $("#videos").scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (problem) {
    $("#render-error").textContent = problem.message;
  }
  updateRender();
});

async function loadVideos() {
  videos = await api("GET", "/api/videos");
  $("#videos").hidden = !videos.length;
  // Redrawing only on a change keeps focus and "Copied" in place.
  if (JSON.stringify(videos) !== showing) $("#videos ul").replaceChildren(...videos.map((v) => videoRow(v, loadVideos)));
  showing = JSON.stringify(videos);
  updateRender();
  poll();
}
async function poll() {
  if (polling || !active()) return;
  polling = true;
  await wait(2000);
  polling = false;
  // A dropped connection is retried; being signed out is not.
  loadVideos().catch((problem) => problem.status === 401 || poll());
}

async function start() {
  info = await api("GET", "/api/overview");
  $("#who").textContent = info.server ? `${info.user.name}, ${info.server}` : info.user.name;
  $("#year").replaceChildren(...info.years.map((y) => el("option", { value: y, textContent: y })));
  // In January the year people want to look back on is the one that just ended.
  if (new Date().getMonth() === 0 && info.years.length > 1) $("#year").selectedIndex = 1;
  $("#theme").replaceChildren(...info.themes.map((t) => el("option", { value: t.id, textContent: t.name })));
  $("#theme-row").hidden = info.themes.length < 2;
  $("#sign-in").hidden = true;
  $("#studio").hidden = $("#account").hidden = false;
  fillAccess();
  loadYear();
  loadVideos();
}
const ssoMessage = SSO_MESSAGES[new URLSearchParams(location.search).get("sso")];
if (location.search) history.replaceState(null, "", "/");
start().catch((problem) => showSignIn(problem.status === 401 ? ssoMessage : problem.message));
