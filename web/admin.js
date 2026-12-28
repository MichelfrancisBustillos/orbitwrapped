const signedOut = () => location.assign("/");
const unticked = new Set();
let info, showing = "", polling = false;

const chosen = () => info.people.filter((p) => !unticked.has(p.id)).map((p) => p.id);
function countChosen() {
  const count = chosen().length;
  $("#run-form .button").textContent = `Create ${count} video${count === 1 ? "" : "s"}`;
  $("#run-form .button").disabled = !count;
  $("#all").checked = count === info.people.length;
}

function personRow(person) {
  const box = el("input", { type: "checkbox", checked: !unticked.has(person.id) });
  box.addEventListener("change", () => {
    box.checked ? unticked.delete(person.id) : unticked.add(person.id);
    countChosen();
  });
  const about = el("span", {}, person.name, el("small", { textContent: `${person.username}, ${person.addedByAdmin ? "added by an admin" : "joined on their own"}` }));
  if (person.problem) about.append(el("small", { className: "error", textContent: person.problem }));
  const row = el("div", { className: "person" }, el("label", { className: "check" }, box, about));
  if (person.addedByAdmin) {
    const remove = el("button", { className: "quiet", textContent: "Remove", ariaLabel: `Remove ${person.name}` });
    remove.addEventListener("click", () => attempt($("#page-error"), async () => {
      if (!confirm(`Remove ${person.name} and erase their saved key? Finished videos stay.`)) return;
      await api("DELETE", `/api/admin/people/${person.id}`);
      await load();
    }));
    row.append(remove);
  }
  return row;
}

const moment = (time) => new Date(time).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
function readerRow(reader) {
  // Phones show each cell under its own label instead of a column.
  const cell = (label, value) => {
    const node = el("td", { textContent: value });
    node.dataset.label = label;
    return node;
  };
  const about = el("small", { textContent: reader.server ? `${reader.username}, ${reader.server}` : reader.username });
  return el("tr", {}, el("th", { scope: "row" }, reader.name, about), cell("First sign-in", moment(reader.firstSignIn)), cell("Last sign-in", moment(reader.lastSignIn)), cell("Created a video", reader.madeVideo ? "Yes" : "No"), cell("Exported it", reader.exported ? "Yes" : "No"));
}

/** A theme or track. `remove` is null for those that can't be removed here. */
function fileRow(name, about, more, remove) {
  const row = el("div", { className: "person" }, el("span", { className: "about" }, name, ...about.filter(Boolean).map((textContent) => el("small", { textContent }))), ...more);
  if (remove) {
    const button = el("button", { className: "quiet", textContent: "Remove", ariaLabel: `Remove ${name}` });
    button.addEventListener("click", () => attempt(remove.error, async () => {
      if (!confirm(`Remove ${name} for everyone? Finished videos stay.`)) return;
      await api("DELETE", remove.path);
      await loadFiles();
    }));
    row.append(button);
  }
  return row;
}
const TRACK_ORIGINS = { bundled: "Comes with OrbitWrapped", added: "Added", theme: "Part of a theme" };
async function loadFiles() {
  const { themes, tracks, problems } = await api("GET", "/api/admin/files");
  $("#themes").replaceChildren(...themes.map((t) => fileRow(
    t.name,
    [t.description, `By ${t.author}. ${t.bundled ? "Comes with OrbitWrapped" : "Added"}.`],
    [el("a", { className: "quiet", href: `/api/admin/themes/${t.id}`, textContent: "Download", ariaLabel: `Download ${t.name}` })],
    t.bundled ? null : { path: `/api/admin/themes/${t.id}`, error: $("#theme-error") },
  )));
  $("#tracks").replaceChildren(...tracks.map((t) => fileRow(
    t.title,
    [[t.artist && `By ${t.artist}`, t.license, TRACK_ORIGINS[t.from]].filter(Boolean).join(". ") + "."],
    [],
    t.from === "added" ? { path: `/api/admin/music/${encodeURIComponent(t.file)}`, error: $("#track-error") } : null,
  )));
  $("#problems").hidden = !problems.length;
  $("#problems ul").replaceChildren(...problems.map((p) => el("li", {}, el("strong", { textContent: p.file }), el("small", { textContent: p.problem }))));
  const theme = $("#theme").value, chosen = $("#music").options.length > 0, music = $("#music").value;
  Object.assign(info, { themes, tracks });
  $("#theme").replaceChildren(...themes.map((t) => el("option", { value: t.id, textContent: t.name })));
  // Keeps what was chosen, also no music, unless it was just removed.
  $("#theme").value = themes.some((t) => t.id === theme) ? theme : themes[0].id;
  fillMusic(chosen ? music : recommendedTrack());
}
function fillMusic(chosen) {
  $("#music").replaceChildren(...info.tracks.map(trackOption), el("option", { value: "", textContent: "No music" }));
  $("#music").value = chosen;
  if ($("#music").selectedIndex < 0) $("#music").value = recommendedTrack() ?? info.defaultTrack;
}
$("#theme").addEventListener("change", () => fillMusic($("#music").value === "" ? "" : recommendedTrack()));

async function attempt(error, action) {
  error.textContent = "";
  try {
    await action();
  } catch (problem) {
    error.textContent = problem.message;
  }
}

async function load() {
  info = await api("GET", "/api/admin");
  // Redrawing only on a change keeps focus in place.
  if (JSON.stringify(info) !== showing) {
    $("#people").replaceChildren(...info.people.map(personRow));
    if (!info.people.length) $("#people").append(el("p", { textContent: "Nobody yet. Add someone below, or ask people to tick “Include me in admin runs” on their own page." }));
    $("#all-row").hidden = info.people.length < 2;
    $("#runs").hidden = $("#run-form").hidden = !info.runs;
    $("#no-runs").hidden = info.runs;
    $("#videos").hidden = !info.videos.length;
    $("#videos ul").replaceChildren(...info.videos.map((v) => videoRow(v, load)));
    countChosen();
  }
  showing = JSON.stringify(info);
  poll();
}
async function poll() {
  if (polling || !info.videos.some(isActive)) return;
  polling = true;
  await wait(3000);
  polling = false;
  load().catch((problem) => problem.status === 401 || poll());
}

$("#all").addEventListener("change", () => {
  unticked.clear();
  if (!$("#all").checked) info.people.forEach((p) => unticked.add(p.id));
  document.querySelectorAll("#people input").forEach((box) => (box.checked = $("#all").checked));
  countChosen();
});
$("#add-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("#add-form .button");
  button.disabled = true;
  await attempt($("#add-form .error"), async () => {
    await api("POST", "/api/admin/people", { key: $("#person-key").value });
    $("#person-key").value = "";
    await load();
  });
  button.disabled = false;
});
$("#run-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("#run-form .button").disabled = true;
  await attempt($("#run-form .error"), async () => {
    await api("POST", "/api/admin/runs", { year: Number($("#year").value), theme: $("#theme").value, music: $("#music").value || null, people: chosen() });
    await load();
    $("#videos").scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  countChosen();
});

$("#theme-file").addEventListener("change", async ({ target }) => {
  const file = target.files[0];
  target.value = "";
  if (!file) return;
  target.disabled = true;
  await attempt($("#theme-error"), async () => {
    await api("POST", "/api/admin/themes", file);
    await loadFiles();
  });
  target.disabled = false;
});
$("#track-file").addEventListener("change", ({ target }) => ($("#track-title").value ||= target.files[0]?.name.replace(/\.[^.]+$/, "") ?? ""));
$("#track-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("#track-form .button"), file = $("#track-file").files[0];
  button.disabled = true;
  await attempt($("#track-form .error"), async () => {
    // The server only keeps plain file names. The title can have any letters.
    const name = file.name.normalize("NFKD").replace(/[^\w .()-]+/g, "").replace(/^\W+/, "");
    const details = { file: name, title: $("#track-title").value, artist: $("#track-artist").value, license: $("#track-license").value, source: $("#track-source").value };
    await api("POST", `/api/admin/music?${new URLSearchParams(details)}`, file);
    $("#track-form").reset();
    await loadFiles();
  });
  button.disabled = false;
});

attempt($("#page-error"), async () => {
  await load();
  $("#year").replaceChildren(...info.years.map((y) => el("option", { value: y, textContent: y })));
  // In January the year people want to look back on is the one that just ended.
  if (new Date().getMonth() === 0) $("#year").selectedIndex = 1;
  await loadFiles();
  $("#readers tbody").replaceChildren(...(await api("GET", "/api/admin/readers")).map(readerRow));
  $("#admin-body").hidden = false;
  if (!info.people.length) return;
  // Shows whose key has stopped working before a run is started.
  await api("POST", "/api/admin/check");
  await load();
});
