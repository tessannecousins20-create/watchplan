 const STORAGE_KEY = "watchlist_data_v2";
const DAY_NAMES = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const FULL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const PLATFORMS = ["Netflix", "Max", "Hulu", "Disney+", "Crunchyroll", "Apple TV+", "YouTube", "Max/Cinema"];

const PLATFORM_URLS = {
  "Netflix": "https://www.netflix.com/search?q=",
  "Max": "https://www.max.com/",
  "Hulu": "https://www.hulu.com/",
  "Disney+": "https://www.disneyplus.com/",
  "Crunchyroll": "https://www.crunchyroll.com/search?q=",
  "Apple TV+": "https://tv.apple.com/",
  "YouTube": "https://www.youtube.com/results?search_query=",
  "Max/Cinema": "https://www.max.com/"
};

const starterData = {
  theme: "dark",
  profileName: "Tess",
  reminders: true,
  autoQueue: true,
  weekOffset: 0,
  activePlatform: null,
  subscribed: {
    "Netflix": true,
    "Max": true,
    "Hulu": true,
    "Disney+": false,
    "Crunchyroll": true,
    "Apple TV+": true,
    "YouTube": true,
    "Max/Cinema": true
  },
  items: [
    {
      id: "1",
      title: "Succession",
      ep: "S4 E3",
      platform: "Max",
      genre: "Drama",
      mood: "Mind-Bending",
      runtime: 62,
      time: "9:00 PM",
      weekOffset: 0,
      dayIndex: 0,
      progress: 100,
      highlight: true,
      badge: "Today's Watch",
      poster: "https://static.tvmaze.com/uploads/images/medium_portrait/454/1136723.jpg",
      rating: 5,
      note: "Good episode.",
      buddies: ""
    },
    {
      id: "2",
      title: "Severance",
      ep: "S1 E7",
      platform: "Apple TV+",
      genre: "Sci-Fi",
      mood: "Mind-Bending",
      runtime: 52,
      time: "8:30 PM",
      weekOffset: 0,
      dayIndex: 1,
      progress: 40,
      highlight: false,
      badge: "Up Next",
      poster: "https://static.tvmaze.com/uploads/images/medium_portrait/549/1373452.jpg",
      rating: 0,
      note: "",
      buddies: ""
    },
    {
      id: "3",
      title: "Interstellar",
      ep: "Movie",
      platform: "Max/Cinema",
      genre: "Sci-Fi",
      mood: "Mind-Bending",
      runtime: 169,
      time: "8:00 PM",
      weekOffset: 0,
      dayIndex: 4,
      progress: 0,
      highlight: true,
      badge: "Movie Night",
      poster: "",
      rating: 0,
      note: "",
      buddies: "Movie night"
    },
    {
      id: "4",
      title: "The Bear",
      ep: "S3 E1",
      platform: "Hulu",
      genre: "Drama",
      mood: "Chill",
      runtime: 35,
      time: "",
      weekOffset: null,
      dayIndex: null,
      progress: 0,
      highlight: false,
      badge: "Premiere",
      poster: "",
      rating: 0,
      note: "",
      buddies: ""
    }
  ]
};

// make a fresh copy so edits don't mutate starterData
function cloneStarter() {
  return JSON.parse(JSON.stringify(starterData));
}

function escapeHtml(val) {
  return String(val ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function stripHtml(html) {
  const temp = document.createElement("div");
  temp.innerHTML = html || "";
  return (temp.textContent || "").replace(/\s+/g, " ").trim();
}

function toHttps(url) {
  if (!url) return "";
  return String(url).replace(/^http:\/\//i, "https://");
}

// fetch with a timeout so slow requests don't hang forever
async function fetchJson(url, ms = 8000) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally {
    clearTimeout(id);
  }
}

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return cloneStarter();
    const data = JSON.parse(saved);
    if (!data || !Array.isArray(data.items)) return cloneStarter();

    return {
      ...cloneStarter(),
      ...data,
      subscribed: { ...starterData.subscribed, ...(data.subscribed || {}) },
      items: data.items.filter((x) => x && typeof x === "object")
    };
  } catch (e) {
    return cloneStarter();
  }
}

let appData = loadData();
let draggedId = null;
let selectedId = null;
let lastQuery = "";
let currentShow = null;
let currentEpisodes = [];

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    return true;
  } catch (e) {
    showStatus("Warning: could not save to localStorage.", false);
    return false;
  }
}

function refreshViews() {
  renderPlatformFilters();
  renderWeek();
  renderDashboard();
  renderBacklog();
  renderPlatforms();
  renderNotifications();
  if (!document.getElementById("view-stats").classList.contains("hidden")) {
    renderStats();
  }
}

function closeModals() {
  document.getElementById("add-modal")?.classList.add("hidden");
  document.getElementById("detail-modal")?.classList.add("hidden");
  selectedId = null;
}

function closeNotifications() {
  document.getElementById("notif-dropdown").classList.add("hidden");
  document.getElementById("notif-btn").setAttribute("aria-expanded", "false");
}

function showStatus(msg, canRetry) {
  document.getElementById("status-text").textContent = msg;
  document.getElementById("retry-btn").classList.toggle("hidden", !canRetry);
  document.getElementById("status-box").classList.remove("hidden");
}

function hideStatus() {
  document.getElementById("status-box").classList.add("hidden");
}

function applyProfileAndTheme() {
  const isDark = appData.theme === "dark";
  document.body.classList.toggle("dark-mode", isDark);
  document.getElementById("theme-toggle-btn").textContent = isDark ? "🌙" : "☀️";

  const name = appData.profileName || "Tess";
  document.getElementById("profile-name").textContent = name;
  document.getElementById("setting-name").value = name;
  document.getElementById("setting-reminders").checked = Boolean(appData.reminders);
  document.getElementById("setting-autoqueue").checked = Boolean(appData.autoQueue);

  const parts = name.trim().split(/\s+/);
  const initials = parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2);
  document.getElementById("avatar-initials").textContent = initials.toUpperCase();

  if (!document.getElementById("view-stats").classList.contains("hidden")) {
    renderStats();
  }
}

function getWeekStart(offset) {
  const d = new Date(2025, 10, 24);
  d.setDate(d.getDate() + offset * 7);
  return d;
}

function getWeekLabel(offset) {
  const start = getWeekStart(offset);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const opts = { month: "short", day: "numeric" };
  return (
    "Week " +
    (48 + offset) +
    ": " +
    start.toLocaleDateString("en-US", opts) +
    " – " +
    end.toLocaleDateString("en-US", opts) +
    ", " +
    end.getFullYear()
  );
}

function formatMins(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h === 0 ? m + "m" : h + "h " + m + "m";
}

function getPlatformClass(platform) {
  const p = String(platform || "").toLowerCase();
  if (p.includes("netflix")) return "plat-netflix";
  if (p.includes("max")) return "plat-max";
  if (p.includes("hulu")) return "plat-hulu";
  if (p.includes("disney")) return "plat-disney";
  if (p.includes("crunchyroll")) return "plat-crunchyroll";
  if (p.includes("apple")) return "plat-apple";
  if (p.includes("youtube")) return "plat-youtube";
  return "";
}

function getNextEpisodeLabel(ep) {
  if (!ep) return null;
  const m = String(ep).trim().match(/^(.*?(?:E|Ep\.?\s*))(\d+)$/i);
  if (!m) return null;
  return m[1] + (Number(m[2]) + 1);
}

function queueNextEpisode(item) {
  const nextEp = getNextEpisodeLabel(item.ep);
  if (!nextEp) return null;

  const baseWeek = item.weekOffset ?? appData.weekOffset;
  const nextWeek = baseWeek + 1;
  const nextDay = item.dayIndex ?? 0;

  const exists = appData.items.some(
    (x) =>
      x.title.toLowerCase() === item.title.toLowerCase() &&
      x.ep.toLowerCase() === nextEp.toLowerCase() &&
      x.weekOffset === nextWeek
  );
  if (exists) return null;

  const nextItem = {
    id: "auto_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
    title: item.title,
    ep: nextEp,
    platform: item.platform,
    genre: item.genre,
    mood: item.mood,
    runtime: item.runtime,
    time: item.time || "8:00 PM",
    weekOffset: nextWeek,
    dayIndex: nextDay,
    progress: 0,
    highlight: false,
    badge: "Auto-Queued",
    poster: item.poster || "",
    rating: 0,
    note: "",
    buddies: item.buddies || ""
  };

  appData.items.push(nextItem);
  return nextItem;
}

function showView(viewName) {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  });
  document.querySelectorAll(".view-section").forEach((sec) => {
    sec.classList.add("hidden");
  });
  document.getElementById("view-" + viewName).classList.remove("hidden");

  if (viewName === "dashboard") renderDashboard();
  if (viewName === "schedule") renderWeek();
  if (viewName === "backlog") renderBacklog();
  if (viewName === "platforms") renderPlatforms();
  if (viewName === "stats") renderStats();
}

function renderPlatformFilters() {
  const wrap = document.getElementById("platform-quick-filters");
  wrap.innerHTML = "";

  for (const plat of PLATFORMS) {
    if (!appData.subscribed[plat]) continue;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "plat-pill" + (appData.activePlatform === plat ? " active" : "");
    btn.textContent = plat === "Max/Cinema" ? "Cinema" : plat;
    btn.addEventListener("click", () => {
      appData.activePlatform = appData.activePlatform === plat ? null : plat;
      saveData();
      renderPlatformFilters();
      renderWeek();
    });
    wrap.appendChild(btn);
  }
}

function makePoster(url, title) {
  const safe = toHttps(url);
  if (!safe) {
    const box = document.createElement("div");
    box.className = "card-poster no-poster";
    box.textContent = "No Image";
    return box;
  }

  const img = document.createElement("img");
  img.src = safe;
  img.alt = title + " poster";
  img.className = "card-poster";
  img.addEventListener("error", () => {
    const box = document.createElement("div");
    box.className = "card-poster no-poster";
    box.textContent = "No Image";
    img.replaceWith(box);
  });
  return img;
}

function createCard(item) {
  const card = document.createElement("div");
  card.className = "show-card";
  card.draggable = true;
  card.tabIndex = 0;
  if (item.highlight) card.classList.add("gold-glow");
  if (appData.activePlatform && item.platform !== appData.activePlatform) card.classList.add("dimmed");

  card.addEventListener("dragstart", () => {
    draggedId = item.id;
  });
  card.addEventListener("dragend", () => {
    draggedId = null;
  });
  card.addEventListener("click", (e) => {
    e.stopPropagation();
    openDetail(item.id);
  });
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openDetail(item.id);
    }
  });

  const top = document.createElement("div");
  top.className = "card-top";
  const platBadge = document.createElement("span");
  platBadge.className = "platform-badge " + getPlatformClass(item.platform);
  platBadge.textContent = item.platform;
  top.appendChild(platBadge);

  if (item.progress === 100) {
    const doneTag = document.createElement("span");
    doneTag.className = "watched-tag";
    doneTag.textContent = "✓ Watched";
    top.appendChild(doneTag);
  }
  card.appendChild(top);

  const body = document.createElement("div");
  body.className = "card-body";
  body.appendChild(makePoster(item.poster, item.title));

  const info = document.createElement("div");
  const titleEl = document.createElement("p");
  titleEl.className = "card-title";
  titleEl.textContent = item.title;

  const subEl = document.createElement("p");
  subEl.className = "card-sub";
  const timeText = item.time ? item.time + " • " : "";
  subEl.textContent = (item.ep || "Episode") + " • " + timeText + item.runtime + "m";

  info.appendChild(titleEl);
  info.appendChild(subEl);
  body.appendChild(info);
  card.appendChild(body);

  const track = document.createElement("div");
  track.className = "progress-track";
  const fill = document.createElement("div");
  fill.className = item.progress === 100 ? "progress-fill done" : "progress-fill";
  fill.style.width = item.progress + "%";
  track.appendChild(fill);
  card.appendChild(track);

  if (item.badge || item.buddies) {
    const row = document.createElement("div");
    row.className = "badge-row";
    if (item.badge) {
      const b = document.createElement("span");
      b.className = "event-badge";
      b.textContent = item.badge;
      row.appendChild(b);
    }
    if (item.buddies) {
      const b = document.createElement("span");
      b.className = "event-badge";
      b.textContent = item.buddies;
      row.appendChild(b);
    }
    card.appendChild(row);
  }

  return card;
}

function renderWeek() {
  document.getElementById("week-label").textContent = getWeekLabel(appData.weekOffset);
  const grid = document.getElementById("week-grid");
  grid.innerHTML = "";

  const start = getWeekStart(appData.weekOffset);

  for (let day = 0; day < 7; day++) {
    const date = new Date(start);
    date.setDate(start.getDate() + day);

    const items = appData.items.filter(
      (item) => item.weekOffset === appData.weekOffset && item.dayIndex === day
    );
    const totalMins = items.reduce((sum, item) => sum + (Number(item.runtime) || 0), 0);

    const col = document.createElement("div");
    col.className = "day-col";
    col.addEventListener("dragover", (e) => {
      e.preventDefault();
      col.classList.add("drag-over");
    });
    col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
    col.addEventListener("drop", (e) => {
      e.preventDefault();
      col.classList.remove("drag-over");
      const item = appData.items.find((x) => x.id === draggedId);
      if (item) {
        item.weekOffset = appData.weekOffset;
        item.dayIndex = day;
        saveData();
        refreshViews();
      }
      draggedId = null;
    });

    const head = document.createElement("div");
    head.className = "day-head";
    head.innerHTML =
      "<span>" + DAY_NAMES[day] + " " + date.getDate() + "</span>" +
      '<span class="day-total">' + formatMins(totalMins) + "</span>";
    col.appendChild(head);

    const list = document.createElement("div");
    list.className = "day-cards";
    for (const item of items) {
      list.appendChild(createCard(item));
    }
    col.appendChild(list);
    grid.appendChild(col);
  }
}

function renderDashboard() {
  const tonight = document.getElementById("dash-tonight");
  const upnext = document.getElementById("dash-upnext");
  const ratings = document.getElementById("dash-ratings");
  const premieres = document.getElementById("dash-premieres");
  tonight.innerHTML = upnext.innerHTML = ratings.innerHTML = premieres.innerHTML = "";

  const monItems = appData.items.filter((i) => i.weekOffset === appData.weekOffset && i.dayIndex === 0);
  monItems.forEach((i) => tonight.appendChild(createCard(i)));
  if (!monItems.length) tonight.textContent = "Nothing scheduled for tonight.";

  const partial = appData.items.filter((i) => i.progress > 0 && i.progress < 100);
  partial.forEach((i) => upnext.appendChild(createCard(i)));
  if (!partial.length) upnext.textContent = "No partially watched shows.";

  const rated = appData.items.filter((i) => i.rating > 0);
  rated.forEach((i) => {
    const p = document.createElement("p");
    p.className = "small-note";
    p.textContent = i.title + " (" + i.ep + "): " + "★".repeat(i.rating) + (i.note ? " — " + i.note : "");
    ratings.appendChild(p);
  });
  if (!rated.length) ratings.textContent = "No ratings yet.";

  const prems = appData.items.filter(
    (i) => i.weekOffset === appData.weekOffset && i.badge && i.badge.toLowerCase().includes("premiere")
  );
  prems.forEach((i) => premieres.appendChild(createCard(i)));
  if (!prems.length) premieres.textContent = "No premieres this week.";
}

function renderBacklog() {
  const genre = document.getElementById("backlog-genre-filter").value;
  const runtime = document.getElementById("backlog-runtime-filter").value;
  const mood = document.getElementById("backlog-mood-filter").value;
  const list = document.getElementById("backlog-list");
  list.innerHTML = "";

  const items = appData.items.filter((item) => {
    if (item.dayIndex !== null) return false;
    if (genre !== "all" && item.genre !== genre) return false;
    if (mood !== "all" && item.mood !== mood) return false;
    if (runtime === "short" && item.runtime >= 45) return false;
    if (runtime === "medium" && (item.runtime < 45 || item.runtime > 90)) return false;
    if (runtime === "long" && item.runtime <= 90) return false;
    return true;
  });

  if (!items.length) {
    list.textContent = "No backlog items match those filters.";
    return;
  }
  items.forEach((item) => list.appendChild(createCard(item)));
}

function renderPlatforms() {
  const wrap = document.getElementById("platforms-list");
  wrap.innerHTML = "";

  for (const plat of PLATFORMS) {
    const card = document.createElement("div");
    card.className = "platform-card";

    const label = document.createElement("span");
    label.textContent = plat;

    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = Boolean(appData.subscribed[plat]);
    box.addEventListener("change", () => {
      appData.subscribed[plat] = box.checked;
      if (!box.checked && appData.activePlatform === plat) {
        appData.activePlatform = null;
      }
      saveData();
      renderPlatformFilters();
      renderWeek();
    });

    card.appendChild(label);
    card.appendChild(box);
    wrap.appendChild(card);
  }
}

function renderStats() {
  const watched = appData.items.filter((i) => i.progress === 100);
  const totalMins = watched.reduce((sum, i) => sum + (Number(i.runtime) || 0), 0);
  const byPlat = {};

  for (const item of watched) {
    byPlat[item.platform] = (byPlat[item.platform] || 0) + (Number(item.runtime) || 0);
  }

  document.getElementById("stats-summary").innerHTML =
    '<div class="stat-box"><div class="stat-num">' + escapeHtml(formatMins(totalMins)) + '</div><div class="small-note">Total Watched</div></div>' +
    '<div class="stat-box"><div class="stat-num">' + watched.length + '</div><div class="small-note">Completed</div></div>' +
    '<div class="stat-box"><div class="stat-num">' + appData.items.length + '</div><div class="small-note">In Library</div></div>';

  const canvas = document.getElementById("stats-canvas");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const keys = Object.keys(byPlat);
  if (!keys.length) {
    document.getElementById("stats-canvas-text").textContent =
      "Text summary: 0 minutes watched across all platforms. Mark items as Watched to update the chart.";
  } else {
    const maxVal = Math.max(...keys.map((k) => byPlat[k]));
    keys.forEach((k, i) => {
      const h = Math.round((byPlat[k] / maxVal) * 120);
      const x = 30 + i * 72;
      const y = 160 - h;
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(x, y, 42, h);
      ctx.fillStyle = appData.theme === "dark" ? "#f1f5f9" : "#0f172a";
      ctx.font = "11px Arial";
      ctx.fillText(byPlat[k] + "m", x + 6, y - 5);
      ctx.fillText(k.slice(0, 7), x + 2, 178);
    });

    document.getElementById("stats-canvas-text").textContent =
      "Text summary: " + keys.map((k) => k + " (" + formatMins(byPlat[k]) + ")").join(", ") + ".";
  }

  const log = document.getElementById("reviews-log");
  log.innerHTML = "";
  const rated = appData.items.filter((i) => i.rating > 0 || i.note);
  if (!rated.length) {
    log.textContent = "No ratings or notes saved yet.";
    return;
  }

  rated.forEach((i) => {
    const div = document.createElement("div");
    div.className = "notif-item";
    div.textContent =
      i.title + " (" + i.ep + ") — " + (i.rating ? "★".repeat(i.rating) : "Unrated") + (i.note ? ": " + i.note : "");
    log.appendChild(div);
  });
}

function renderNotifications() {
  const dd = document.getElementById("notif-dropdown");
  if (!appData.reminders) {
    document.getElementById("notif-badge").textContent = "0";
    dd.innerHTML = '<div class="notif-item">Reminders are turned off in Settings.</div>';
    return;
  }

  const alerts = appData.items.filter((i) => {
    if (i.weekOffset !== appData.weekOffset || !i.badge) return false;
    const b = i.badge.toLowerCase();
    return b.includes("premiere") || b.includes("finale") || b.includes("movie night");
  });

  document.getElementById("notif-badge").textContent = alerts.length;
  dd.innerHTML = alerts.length
    ? alerts.map((a) => '<div class="notif-item">' + escapeHtml(a.title) + " — " + escapeHtml(a.badge) + "</div>").join("")
    : '<div class="notif-item">No alerts for this week.</div>';
}

function renderInspectorEpisodes() {
  const seasonSelect = document.getElementById("inspector-season-select");
  const list = document.getElementById("inspector-episodes-list");
  const statusEl = document.getElementById("inspector-status");
  list.innerHTML = "";

  if (!currentShow || !currentEpisodes.length) {
    statusEl.textContent = "No episode list available for this show.";
    return;
  }

  const selectedSeason = seasonSelect.value;
  const eps =
    selectedSeason === "all"
      ? currentEpisodes
      : currentEpisodes.filter((ep) => String(ep.season) === String(selectedSeason));

  const totalRuntime = eps.reduce((sum, ep) => sum + (Number(ep.runtime) || 0), 0);
  const label = selectedSeason === "all" ? "All seasons" : "Season " + selectedSeason;
  statusEl.textContent = label + ": " + eps.length + " episodes • Total runtime: " + formatMins(totalRuntime) + ".";

  eps.slice(0, 12).forEach((ep) => {
    const div = document.createElement("div");
    div.className = "episode-item";
    const code = "S" + (ep.season || 1) + "E" + (ep.number || "?");
    const rt = ep.runtime ? ep.runtime + "m" : "Runtime N/A";
    div.textContent = code + " — " + (ep.name || "Untitled") + " (" + rt + ")";
    list.appendChild(div);
  });
}

async function selectShowForDetails(show, cardEl) {
  currentShow = show;
  currentEpisodes = [];

  document.querySelectorAll("#global-search-results .show-card").forEach((el) => {
    el.classList.toggle("selected", el === cardEl);
  });

  const inspector = document.getElementById("show-inspector");
  const seasonSelect = document.getElementById("inspector-season-select");
  const statusEl = document.getElementById("inspector-status");

  inspector.classList.remove("hidden");
  document.getElementById("inspector-title").textContent = show.name;

  const year = show.premiered ? show.premiered.slice(0, 4) : "Year N/A";
  const lang = show.language || "Language N/A";
  const genres = show.genres && show.genres.length ? show.genres.join(", ") : "Genre N/A";
  document.getElementById("inspector-meta").textContent = year + " • " + lang + " • " + genres;
  document.getElementById("inspector-summary-text").textContent = stripHtml(show.summary) || "No summary available.";

  seasonSelect.innerHTML = '<option value="all">All Seasons</option>';
  document.getElementById("inspector-episodes-list").innerHTML = "";
  statusEl.textContent = "Loading episodes from TVmaze...";

  try {
    const eps = await fetchJson("https://api.tvmaze.com/shows/" + encodeURIComponent(show.id) + "/episodes");
    currentEpisodes = Array.isArray(eps) ? eps : [];

    const seasons = [...new Set(currentEpisodes.map((e) => e.season).filter(Boolean))].sort((a, b) => a - b);
    for (const s of seasons) {
      const opt = document.createElement("option");
      opt.value = String(s);
      opt.textContent = "Season " + s;
      seasonSelect.appendChild(opt);
    }

    renderInspectorEpisodes();
  } catch (e) {
    statusEl.textContent = "Could not load episodes for " + show.name + ". You can still schedule the show below.";
  }
}

async function searchShows(term) {
  lastQuery = term;
  const panel = document.getElementById("search-results-panel");
  const container = document.getElementById("global-search-results");
  const emptyEl = document.getElementById("search-empty-state");

  panel.classList.remove("hidden");
  container.innerHTML = "";
  emptyEl.classList.add("hidden");
  document.getElementById("show-inspector").classList.add("hidden");
  showStatus("Searching TVmaze...", false);

  const localMatches = appData.items.filter(
    (i) => i.title.toLowerCase().includes(term.toLowerCase()) || i.platform.toLowerCase().includes(term.toLowerCase())
  );
  localMatches.forEach((i) => container.appendChild(createCard(i)));

  try {
    const results = await fetchJson("https://api.tvmaze.com/search/shows?q=" + encodeURIComponent(term));
    hideStatus();

    if (!Array.isArray(results) || (!results.length && !localMatches.length)) {
      emptyEl.textContent = 'No shows found for "' + term + '". Try another title or check your spelling.';
      emptyEl.classList.remove("hidden");
      return;
    }

    if (!results.length) {
      emptyEl.textContent = 'No new TVmaze matches for "' + term + '" (showing saved watchlist matches).';
      emptyEl.classList.remove("hidden");
    }

    for (const entry of results.slice(0, 6)) {
      const s = entry.show;
      if (!s) continue;
      const poster = toHttps(s.image?.medium || "");
      const year = s.premiered ? s.premiered.slice(0, 4) : "N/A";
      const genre = s.genres?.[0] || "Drama";

      const card = document.createElement("div");
      card.className = "show-card";
      card.tabIndex = 0;

      const body = document.createElement("div");
      body.className = "card-body";
      body.appendChild(makePoster(poster, s.name));

      const meta = document.createElement("div");
      meta.innerHTML =
        '<p class="card-title">' + escapeHtml(s.name) + "</p>" +
        '<p class="card-sub">' + escapeHtml(year) + " • " + escapeHtml(s.language || "N/A") + " • " + escapeHtml(genre) + "</p>";
      body.appendChild(meta);
      card.appendChild(body);

      card.addEventListener("click", (e) => {
        if (e.target.closest(".search-add-row")) return;
        selectShowForDetails(s, card);
      });
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectShowForDetails(s, card);
        }
      });

      const row = document.createElement("div");
      row.className = "search-add-row";
      row.innerHTML =
        '<select class="day-choice" aria-label="Choose day for ' + escapeHtml(s.name) + '">' +
        '<option value="backlog">Backlog</option>' +
        FULL_DAYS.map((d, idx) => '<option value="' + idx + '"' + (idx === 0 ? " selected" : "") + ">" + d + "</option>").join("") +
        "</select>" +
        '<button type="button" class="small-btn gold-btn add-btn">+ Add</button>';

      const select = row.querySelector(".day-choice");
      row.querySelector(".add-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        const isBacklog = select.value === "backlog";
        appData.items.push({
          id: "tvm_" + s.id + "_" + Date.now(),
          title: s.name,
          ep: "S1 E1",
          platform: "Netflix",
          genre,
          mood: "Chill",
          runtime: s.averageRuntime || 45,
          time: isBacklog ? "" : "8:00 PM",
          weekOffset: isBacklog ? null : appData.weekOffset,
          dayIndex: isBacklog ? null : Number(select.value),
          progress: 0,
          highlight: false,
          badge: "Up Next",
          poster,
          rating: 0,
          note: "",
          buddies: ""
        });
        saveData();
        refreshViews();
        showStatus("Added " + s.name + " to " + (isBacklog ? "Backlog" : FULL_DAYS[Number(select.value)]) + "!", false);
      });

      card.appendChild(row);
      container.appendChild(card);
    }
  } catch (e) {
    showStatus("TVmaze search failed. Showing local matches only.", true);
  }
}

function openDetail(id) {
  const modal = document.getElementById("detail-modal");
  const item = appData.items.find((x) => String(x.id) === String(id));
  closeModals();

  if (!item) {
    showStatus("Could not find that show in your watchlist.", false);
    return;
  }

  selectedId = item.id;
  document.getElementById("detail-title").textContent = item.title + " (" + (item.ep || "Episode") + ")";
  document.getElementById("detail-meta").textContent = item.platform + " • " + item.runtime + "m • " + (item.genre || "Show");

  const link = document.getElementById("detail-watch-link");
  link.href = (PLATFORM_URLS[item.platform] || "https://www.google.com/search?q=") + encodeURIComponent(item.title);

  const prog = Number(item.progress) || 0;
  document.getElementById("det-prog").value = prog;
  document.getElementById("det-prog-val").textContent = prog + "%";
  document.getElementById("det-rating").value = String(item.rating || 0);
  document.getElementById("det-note").value = item.note || "";
  document.getElementById("det-buddies").value = item.buddies || "";
  document.getElementById("det-day").value = item.dayIndex == null ? "backlog" : String(item.dayIndex);

  modal.classList.remove("hidden");
}

// event listeners
document.getElementById("inspector-season-select").addEventListener("change", renderInspectorEpisodes);

document.getElementById("inspector-add-btn").addEventListener("click", () => {
  if (!currentShow) return;
  appData.items.push({
    id: "tvm_" + currentShow.id + "_" + Date.now(),
    title: currentShow.name,
    ep: "S1 E1",
    platform: "Netflix",
    genre: currentShow.genres?.[0] || "Drama",
    mood: "Chill",
    runtime: currentShow.averageRuntime || 45,
    time: "8:00 PM",
    weekOffset: appData.weekOffset,
    dayIndex: 0,
    progress: 0,
    highlight: false,
    badge: "Up Next",
    poster: toHttps(currentShow.image?.medium || ""),
    rating: 0,
    note: "",
    buddies: ""
  });
  saveData();
  refreshViews();
  showStatus("Added " + currentShow.name + " to Monday's schedule.", false);
});

document.addEventListener("click", (e) => {
  if (e.target.closest("#close-detail-modal-btn") || e.target.closest("#close-add-modal-btn")) {
    e.preventDefault();
    closeModals();
    return;
  }
  if (e.target.classList?.contains("modal")) {
    closeModals();
    return;
  }
  if (!e.target.closest(".notif-wrap")) {
    closeNotifications();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeModals();
    closeNotifications();
  }
});

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => showView(btn.dataset.view));
});

document.getElementById("theme-toggle-btn").addEventListener("click", () => {
  appData.theme = appData.theme === "dark" ? "light" : "dark";
  saveData();
  applyProfileAndTheme();
});

document.getElementById("prev-week-btn").addEventListener("click", () => {
  appData.weekOffset -= 1;
  saveData();
  renderWeek();
  renderDashboard();
  renderNotifications();
});

document.getElementById("next-week-btn").addEventListener("click", () => {
  appData.weekOffset += 1;
  saveData();
  renderWeek();
  renderDashboard();
  renderNotifications();
});

document.getElementById("global-search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = document.getElementById("global-search-input").value.trim();
  if (q) searchShows(q);
});

document.getElementById("close-search-btn").addEventListener("click", () => {
  document.getElementById("search-results-panel").classList.add("hidden");
});

document.getElementById("retry-btn").addEventListener("click", () => {
  if (lastQuery) searchShows(lastQuery);
});

document.getElementById("notif-btn").addEventListener("click", (e) => {
  e.stopPropagation();
  const dd = document.getElementById("notif-dropdown");
  const isOpen = !dd.classList.contains("hidden");
  dd.classList.toggle("hidden", isOpen);
  e.currentTarget.setAttribute("aria-expanded", String(!isOpen));
});

document.getElementById("open-add-modal-btn").addEventListener("click", () => {
  closeModals();
  document.getElementById("add-modal").classList.remove("hidden");
});

document.getElementById("add-item-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("add-title").value.trim();
  if (!title) return;

  const dayVal = document.getElementById("add-day").value;
  const isBacklog = dayVal === "backlog";
  const runtime = Math.max(1, Number(document.getElementById("add-runtime").value) || 45);

  appData.items.push({
    id: "custom_" + Date.now(),
    title,
    ep: document.getElementById("add-ep").value.trim() || "Episode",
    platform: document.getElementById("add-platform").value,
    genre: document.getElementById("add-genre").value,
    mood: document.getElementById("add-mood").value,
    runtime,
    time: isBacklog ? "" : document.getElementById("add-time").value.trim(),
    weekOffset: isBacklog ? null : appData.weekOffset,
    dayIndex: isBacklog ? null : Number(dayVal),
    progress: 0,
    highlight: document.getElementById("add-highlight").checked,
    badge: document.getElementById("add-badge").value.trim(),
    poster: "",
    rating: 0,
    note: "",
    buddies: ""
  });

  saveData();
  e.target.reset();
  document.getElementById("add-runtime").value = "45";
  document.getElementById("add-genre").value = "Drama";
  closeModals();
  refreshViews();
  showStatus('Added "' + title + '" to ' + (isBacklog ? "Backlog" : FULL_DAYS[Number(dayVal)]) + ".", false);
});

["backlog-genre-filter", "backlog-runtime-filter", "backlog-mood-filter"].forEach((id) => {
  document.getElementById(id).addEventListener("change", renderBacklog);
});

document.getElementById("save-settings-btn").addEventListener("click", () => {
  const name = document.getElementById("setting-name").value.trim();
  appData.profileName = name || "Tess";
  appData.reminders = document.getElementById("setting-reminders").checked;
  appData.autoQueue = document.getElementById("setting-autoqueue").checked;
  saveData();
  applyProfileAndTheme();
  renderNotifications();
  showStatus("Preferences saved.", false);
});

document.getElementById("det-prog").addEventListener("input", (e) => {
  document.getElementById("det-prog-val").textContent = e.target.value + "%";
});

document.getElementById("det-save-btn").addEventListener("click", () => {
  if (!selectedId) return;
  const item = appData.items.find((x) => String(x.id) === String(selectedId));
  if (!item) return;

  const wasDone = item.progress === 100;
  const dayVal = document.getElementById("det-day").value;
  const isBacklog = dayVal === "backlog";

  item.progress = Number(document.getElementById("det-prog").value) || 0;
  item.rating = Number(document.getElementById("det-rating").value) || 0;
  item.note = document.getElementById("det-note").value.trim();
  item.buddies = document.getElementById("det-buddies").value.trim();
  item.dayIndex = isBacklog ? null : Number(dayVal);
  item.weekOffset = isBacklog ? null : (item.weekOffset ?? appData.weekOffset);

  let msg = 'Saved changes to "' + item.title + '".';
  if (!wasDone && item.progress === 100 && appData.autoQueue) {
    const next = queueNextEpisode(item);
    if (next) msg += " Auto-queued " + next.ep + " for Week " + (48 + next.weekOffset) + ".";
  }

  saveData();
  closeModals();
  refreshViews();
  showStatus(msg, false);
});

document.getElementById("det-watched-btn").addEventListener("click", () => {
  if (!selectedId) return;
  const item = appData.items.find((x) => String(x.id) === String(selectedId));
  if (!item) return;

  const wasDone = item.progress === 100;
  item.progress = 100;
  document.getElementById("det-prog").value = "100";
  document.getElementById("det-prog-val").textContent = "100%";

  let msg = 'Marked "' + item.title + '" as watched.';
  if (!wasDone && appData.autoQueue) {
    const next = queueNextEpisode(item);
    if (next) msg += " Auto-queued " + next.ep + " for Week " + (48 + next.weekOffset) + ".";
  }

  saveData();
  closeModals();
  refreshViews();
  showStatus(msg, false);
});

document.getElementById("det-delete-btn").addEventListener("click", () => {
  if (!selectedId) return;
  const idx = appData.items.findIndex((x) => String(x.id) === String(selectedId));
  if (idx === -1) return;

  const [removed] = appData.items.splice(idx, 1);
  saveData();
  closeModals();
  refreshViews();
  showStatus('Removed "' + removed.title + '" from your watchlist.', false);
});

// initial render
applyProfileAndTheme();
renderPlatformFilters();
renderWeek();
renderDashboard();
renderBacklog();
renderPlatforms();
renderNotifications();
   
