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

function cloneStarterData() {
  return JSON.parse(JSON.stringify(starterData));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripHtml(html) {
  const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}

function normalizeHttpsUrl(url) {
  if (!url) return "";
  return String(url).replace(/^http:\/\//i, "https://");
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneStarterData();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return cloneStarterData();
    const safeItems = parsed.items.filter((item) => item && typeof item === "object");
    return {
      ...cloneStarterData(),
      ...parsed,
      subscribed: { ...starterData.subscribed, ...(parsed.subscribed || {}) },
      items: safeItems
    };
  } catch (err) {
    return cloneStarterData();
  }
}

let appData = loadData();
let draggedItemId = null;
let selectedItemId = null;
let lastQuery = "";
let inspectedShow = null;
let inspectedEpisodes = [];

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    return true;
  } catch (err) {
    showStatus("Warning: could not save to localStorage in this browser context.", false);
    return false;
  }
}

function closeModals() {
  ["add-modal", "detail-modal"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  });
  selectedItemId = null;
}

function closeNotifications() {
  document.getElementById("notif-dropdown").classList.add("hidden");
  document.getElementById("notif-btn").setAttribute("aria-expanded", "false");
}

function showStatus(text, showRetry) {
  document.getElementById("status-text").textContent = text;
  document.getElementById("retry-btn").classList.toggle("hidden", !showRetry);
  document.getElementById("status-box").classList.remove("hidden");
}

function hideStatus() {
  document.getElementById("status-box").classList.add("hidden");
}

function applyProfileAndTheme() {
  const dark = appData.theme === "dark";
  document.body.classList.toggle("dark-mode", dark);
  document.getElementById("theme-toggle-btn").textContent = dark ? "🌙" : "☀️";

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
  const start = new Date(2025, 10, 24);
  start.setDate(start.getDate() + offset * 7);
  return start;
}

function getWeekLabel(offset) {
  const start = getWeekStart(offset);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const fmt = { month: "short", day: "numeric" };
  return "Week " + (48 + offset) + ": " + start.toLocaleDateString("en-US", fmt) + " – " + end.toLocaleDateString("en-US", fmt) + ", " + end.getFullYear();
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
  const match = String(ep).trim().match(/^(.*?(?:E|Ep\.?\s*))(\d+)$/i);
  if (!match) return null;
  return `${match[1]}${Number(match[2]) + 1}`;
}

function showView(name) {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === name);
  });
  document.querySelectorAll(".view-section").forEach((sec) => {
    sec.classList.add("hidden");
  });
  document.getElementById("view-" + name).classList.remove("hidden");

  if (name === "dashboard") renderDashboard();
  if (name === "schedule") renderWeek();
  if (name === "backlog") renderBacklog();
  if (name === "platforms") renderPlatforms();
  if (name === "stats") renderStats();
}

function renderPlatformFilters() {
  const wrap = document.getElementById("platform-quick-filters");
  wrap.innerHTML = "";

  PLATFORMS.forEach((plat) => {
    if (!appData.subscribed[plat]) return;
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
  });
}

function buildPosterNode(posterUrl, title) {
  const safeUrl = normalizeHttpsUrl(posterUrl);
  if (!safeUrl) {
    const fallback = document.createElement("div");
    fallback.className = "card-poster no-poster";
    fallback.textContent = "No Image";
    return fallback;
  }

  const img = document.createElement("img");
  img.src = safeUrl;
  img.alt = `${title} poster`;
  img.className = "card-poster";
  img.addEventListener("error", () => {
    const fallback = document.createElement("div");
    fallback.className = "card-poster no-poster";
    fallback.textContent = "No Image";
    img.replaceWith(fallback);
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

  card.addEventListener("dragstart", () => { draggedItemId = item.id; });
  card.addEventListener("dragend", () => { draggedItemId = null; });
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
  const badge = document.createElement("span");
  badge.className = `platform-badge ${getPlatformClass(item.platform)}`;
  badge.textContent = item.platform;
  top.appendChild(badge);

  if (item.progress === 100) {
    const watched = document.createElement("span");
    watched.className = "watched-tag";
    watched.textContent = "✓ Watched";
    top.appendChild(watched);
  }
  card.appendChild(top);

  const body = document.createElement("div");
  body.className = "card-body";
  body.appendChild(buildPosterNode(item.poster, item.title));

  const info = document.createElement("div");
  const titleEl = document.createElement("p");
  titleEl.className = "card-title";
  titleEl.textContent = item.title;

  const subEl = document.createElement("p");
  subEl.className = "card-sub";
  const timePart = item.time ? item.time + " • " : "";
  subEl.textContent = `${item.ep || "Episode"} • ${timePart}${item.runtime}m`;

  info.appendChild(titleEl);
  info.appendChild(subEl);
  body.appendChild(info);
  card.appendChild(body);

  const track = document.createElement("div");
  track.className = "progress-track";
  const fill = document.createElement("div");
  fill.className = item.progress === 100 ? "progress-fill done" : "progress-fill";
  fill.style.width = `${item.progress}%`;
  track.appendChild(fill);
  card.appendChild(track);

  if (item.badge || item.buddies) {
    const badges = document.createElement("div");
    badges.className = "badge-row";
    if (item.badge) {
      const b = document.createElement("span");
      b.className = "event-badge";
      b.textContent = item.badge;
      badges.appendChild(b);
    }
    if (item.buddies) {
      const b = document.createElement("span");
      b.className = "event-badge";
      b.textContent = item.buddies;
      badges.appendChild(b);
    }
    card.appendChild(badges);
  }

  return card;
}

function renderWeek() {
  document.getElementById("week-label").textContent = getWeekLabel(appData.weekOffset);
  const grid = document.getElementById("week-grid");
  grid.innerHTML = "";

  const weekStart = getWeekStart(appData.weekOffset);

  for (let day = 0; day < 7; day++) {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + day);

    const dayItems = appData.items.filter(
      (item) => item.weekOffset === appData.weekOffset && item.dayIndex === day
    );
    const totalMins = dayItems.reduce((sum, item) => sum + (Number(item.runtime) || 0), 0);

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
      const item = appData.items.find((x) => x.id === draggedItemId);
      if (item) {
        item.weekOffset = appData.weekOffset;
        item.dayIndex = day;
        saveData();
        renderWeek();
        renderBacklog();
        renderDashboard();
        renderNotifications();
      }
      draggedItemId = null;
    });

    const head = document.createElement("div");
    head.className = "day-head";
    head.innerHTML = `<span>${DAY_NAMES[day]} ${date.getDate()}</span><span class="day-total">${formatMins(totalMins)}</span>`;
    col.appendChild(head);

    const list = document.createElement("div");
    list.className = "day-cards";
    dayItems.forEach((item) => list.appendChild(createCard(item)));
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
    p.textContent = `${i.title} (${i.ep}): ${"★".repeat(i.rating)}${i.note ? " — " + i.note : ""}`;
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

  PLATFORMS.forEach((plat) => {
    const card = document.createElement("div");
    card.className = "platform-card";
    const span = document.createElement("span");
    span.textContent = plat;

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

    card.appendChild(span);
    card.appendChild(box);
    wrap.appendChild(card);
  });
}

function renderStats() {
  const watched = appData.items.filter((i) => i.progress === 100);
  const totalMins = watched.reduce((sum, i) => sum + (Number(i.runtime) || 0), 0);
  const totalsByPlatform = {};

  watched.forEach((i) => {
    totalsByPlatform[i.platform] = (totalsByPlatform[i.platform] || 0) + (Number(i.runtime) || 0);
  });

  document.getElementById("stats-summary").innerHTML = `
    <div class="stat-box"><div class="stat-num">${escapeHtml(formatMins(totalMins))}</div><div class="small-note">Total Watched</div></div>
    <div class="stat-box"><div class="stat-num">${watched.length}</div><div class="small-note">Completed</div></div>
    <div class="stat-box"><div class="stat-num">${appData.items.length}</div><div class="small-note">In Library</div></div>
  `;

  const canvas = document.getElementById("stats-canvas");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const keys = Object.keys(totalsByPlatform);
  if (!keys.length) {
    document.getElementById("stats-canvas-text").textContent = "Text summary: 0 minutes watched across all platforms. Mark items as Watched to update the chart.";
  } else {
    const maxVal = Math.max(...keys.map((k) => totalsByPlatform[k]));
    keys.forEach((k, idx) => {
      const h = Math.round((totalsByPlatform[k] / maxVal) * 120);
      const x = 30 + idx * 72;
      const y = 160 - h;
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(x, y, 42, h);
      ctx.fillStyle = appData.theme === "dark" ? "#f1f5f9" : "#0f172a";
      ctx.font = "11px Arial";
      ctx.fillText(totalsByPlatform[k] + "m", x + 6, y - 5);
      ctx.fillText(k.slice(0, 7), x + 2, 178);
    });
    document.getElementById("stats-canvas-text").textContent =
      "Text summary: " + keys.map((k) => `${k} (${formatMins(totalsByPlatform[k])})`).join(", ") + ".";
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
    div.textContent = `${i.title} (${i.ep}) — ${i.rating ? "★".repeat(i.rating) : "Unrated"}${i.note ? ": " + i.note : ""}`;
    log.appendChild(div);
  });
}

function renderNotifications() {
  const dd = document.getElementById("notif-dropdown");
  if (!appData.reminders) {
    document.getElementById("notif-badge").textContent = "0";
    dd.innerHTML = `<div class="notif-item">Reminders are turned off in Settings.</div>`;
    return;
  }

  const alerts = appData.items.filter((i) => {
    if (i.weekOffset !== appData.weekOffset || !i.badge) return false;
    const b = i.badge.toLowerCase();
    return b.includes("premiere") || b.includes("finale") || b.includes("movie night");
  });

  document.getElementById("notif-badge").textContent = alerts.length;
  dd.innerHTML = alerts.length
    ? alerts.map((a) => `<div class="notif-item">${escapeHtml(a.title)} — ${escapeHtml(a.badge)}</div>`).join("")
    : `<div class="notif-item">No alerts for this week.</div>`;
}

function renderInspectorEpisodes() {
  const seasonSelect = document.getElementById("inspector-season-select");
  const list = document.getElementById("inspector-episodes-list");
  const statusEl = document.getElementById("inspector-status");
  list.innerHTML = "";

  if (!inspectedShow || !inspectedEpisodes.length) {
    statusEl.textContent = "No episode list available for this show.";
    return;
  }

  const selectedSeason = seasonSelect.value;
  const filtered = selectedSeason === "all"
    ? inspectedEpisodes
    : inspectedEpisodes.filter((ep) => String(ep.season) === String(selectedSeason));

  const totalRuntime = filtered.reduce((sum, ep) => sum + (Number(ep.runtime) || 0), 0);
  const seasonLabel = selectedSeason === "all" ? "All seasons" : `Season ${selectedSeason}`;
  statusEl.textContent = `${seasonLabel}: ${filtered.length} episodes • Total runtime: ${formatMins(totalRuntime)}.`;

  filtered.slice(0, 12).forEach((ep) => {
    const item = document.createElement("div");
    item.className = "episode-item";
    const code = `S${ep.season || 1}E${ep.number || "?"}`;
    const runtimeTxt = ep.runtime ? `${ep.runtime}m` : "Runtime N/A";
    item.textContent = `${code} — ${ep.name || "Untitled"} (${runtimeTxt})`;
    list.appendChild(item);
  });
}

async function selectShowForDetails(show, cardEl) {
  inspectedShow = show;
  inspectedEpisodes = [];

  document.querySelectorAll("#global-search-results .show-card").forEach((el) => {
    el.classList.toggle("selected", el === cardEl);
  });

  const inspector = document.getElementById("show-inspector");
  const titleEl = document.getElementById("inspector-title");
  const metaEl = document.getElementById("inspector-meta");
  const summaryEl = document.getElementById("inspector-summary-text");
  const seasonSelect = document.getElementById("inspector-season-select");
  const statusEl = document.getElementById("inspector-status");

  inspector.classList.remove("hidden");
  titleEl.textContent = show.name;
  const year = show.premiered ? show.premiered.slice(0, 4) : "Year N/A";
  const lang = show.language || "Language N/A";
  const genres = show.genres && show.genres.length ? show.genres.join(", ") : "Genre N/A";
  metaEl.textContent = `${year} • ${lang} • ${genres}`;
  summaryEl.textContent = stripHtml(show.summary) || "No summary available.";
  seasonSelect.innerHTML = `<option value="all">All Seasons</option>`;
  document.getElementById("inspector-episodes-list").innerHTML = "";
  statusEl.textContent = "Loading episodes from TVmaze...";

  try {
    const episodes = await fetchJsonWithTimeout(
      `https://api.tvmaze.com/shows/${encodeURIComponent(show.id)}/episodes`
    );
    inspectedEpisodes = Array.isArray(episodes) ? episodes : [];

    const seasons = [...new Set(inspectedEpisodes.map((ep) => ep.season).filter(Boolean))].sort((a, b) => a - b);
    seasons.forEach((sNum) => {
      const opt = document.createElement("option");
      opt.value = String(sNum);
      opt.textContent = `Season ${sNum}`;
      seasonSelect.appendChild(opt);
    });

    renderInspectorEpisodes();
  } catch (err) {
    statusEl.textContent = `Could not load episodes for ${show.name}. You can still schedule the show below.`;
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
    const results = await fetchJsonWithTimeout(
      "https://api.tvmaze.com/search/shows?q=" + encodeURIComponent(term)
    );
    hideStatus();

    if (!Array.isArray(results) || (!results.length && !localMatches.length)) {
      emptyEl.textContent = `No shows found for "${term}". Try another title or check your spelling.`;
      emptyEl.classList.remove("hidden");
      return;
    }

    if (!results.length) {
      emptyEl.textContent = `No new TVmaze matches for "${term}" (showing saved watchlist matches).`;
      emptyEl.classList.remove("hidden");
    }

    results.slice(0, 6).forEach((entry) => {
      const s = entry.show;
      if (!s) return;
      const poster = normalizeHttpsUrl(s.image && s.image.medium ? s.image.medium : "");
      const year = s.premiered ? s.premiered.slice(0, 4) : "N/A";
      const genre = (s.genres && s.genres[0]) || "Drama";

      const card = document.createElement("div");
      card.className = "show-card";
      card.tabIndex = 0;

      const body = document.createElement("div");
      body.className = "card-body";
      body.appendChild(buildPosterNode(poster, s.name));

      const meta = document.createElement("div");
      meta.innerHTML = `
        <p class="card-title">${escapeHtml(s.name)}</p>
        <p class="card-sub">${escapeHtml(year)} • ${escapeHtml(s.language || "N/A")} • ${escapeHtml(genre)}</p>
      `;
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
      row.innerHTML = `
        <select class="day-choice" aria-label="Choose day for ${escapeHtml(s.name)}">
          <option value="backlog">Backlog</option>
          ${FULL_DAYS.map((d, idx) => `<option value="${idx}" ${idx === 0 ? "selected" : ""}>${d}</option>`).join("")}
        </select>
        <button type="button" class="small-btn gold-btn add-btn">+ Add</button>
      `;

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
        renderWeek();
        renderBacklog();
        renderDashboard();
        renderNotifications();
        showStatus(`Added ${s.name} to ${isBacklog ? "Backlog" : FULL_DAYS[Number(select.value)]}!`, false);
      });

      card.appendChild(row);
      container.appendChild(card);
    });
  } catch (err) {
    showStatus("TVmaze search failed. Showing local matches only.", true);
  }
}

function openDetail(id) {
  const modal = document.getElementById("detail-modal");
  if (!modal) return;

  const item = appData.items.find((x) => String(x.id) === String(id));
  closeModals();

  if (!item) {
    showStatus("Could not find that show in your watchlist.", false);
    return;
  }

  selectedItemId = item.id;
  document.getElementById("detail-title").textContent = `${item.title} (${item.ep || "Episode"})`;
  document.getElementById("detail-meta").textContent = `${item.platform} • ${item.runtime}m • ${item.genre || "Show"}`;

  const link = document.getElementById("detail-watch-link");
  link.href = (PLATFORM_URLS[item.platform] || "https://www.google.com/search?q=") + encodeURIComponent(item.title);

  document.getElementById("det-prog").value = Number(item.progress) || 0;
  document.getElementById("det-prog-val").textContent = (Number(item.progress) || 0) + "%";
  document.getElementById("det-rating").value = String(item.rating || 0);
  document.getElementById("det-note").value = item.note || "";
  document.getElementById("det-buddies").value = item.buddies || "";
  document.getElementById("det-day").value = item.dayIndex === null || item.dayIndex === undefined ? "backlog" : String(item.dayIndex);

  modal.classList.remove("hidden");
}

document.getElementById("inspector-season-select").addEventListener("change", renderInspectorEpisodes);

document.getElementById("inspector-add-btn").addEventListener("click", () => {
  if (!inspectedShow) return;
  appData.items.push({
    id: "tvm_" + inspectedShow.id + "_" + Date.now(),
    title: inspectedShow.name,
    ep: "S1 E1",
    platform: "Netflix",
    genre: (inspectedShow.genres && inspectedShow.genres[0]) || "Drama",
    mood: "Chill",
    runtime: inspectedShow.averageRuntime || 45,
    time: "8:00 PM",
    weekOffset: appData.weekOffset,
    dayIndex: 0,
    progress: 0,
    highlight: false,
    badge: "Up Next",
    poster: normalizeHttpsUrl(inspectedShow.image && inspectedShow.image.medium ? inspectedShow.image.medium : ""),
    rating: 0,
    note: "",
    buddies: ""
  });
  saveData();
  renderWeek();
  renderDashboard();
  renderNotifications();
  showStatus(`Added ${inspectedShow.name} to Monday's schedule.`, false);
});

document.addEventListener("click", (e) => {
  if (e.target.closest("#close-detail-modal-btn") || e.target.closest("#close-add-modal-btn")) {
    e.preventDefault();
    closeModals();
    return;
  }
  if (e.target.classList && e.target.classList.contains("modal")) {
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
  const nextHidden = !dd.classList.contains("hidden");
  dd.classList.toggle("hidden", nextHidden);
  e.currentTarget.setAttribute("aria-expanded", String(!nextHidden));
});

document.getElementById("open-add-modal-btn").addEventListener("click", () => {
  closeModals();
  document.getElementById("add-modal").classList.remove("hidden");
});

document.getElementById("det-prog").addEventListener("input", function () {
  document.getElementById("det-prog-val").textContent = this.value + "%";
});

document.getElementById("det-save-btn").addEventListener("click", (e) => {
  e.preventDefault();
  e.stopPropagation();

  const item = appData.items.find((x) => String(x.id) === String(selectedItemId));
  if (!item) {
    showStatus("Could not find selected item to save.", false);
    return;
  }

  const nextProgress = Number(document.getElementById("det-prog").value);
  const dayVal = document.getElementById("det-day").value;

  item.progress = Number.isFinite(nextProgress) ? nextProgress : 0;
  item.rating = Number(document.getElementById("det-rating").value) || 0;
  item.note = document.getElementById("det-note").value.trim();
  item.buddies = document.getElementById("det-buddies").value.trim();

  if (dayVal === "backlog") {
    item.dayIndex = null;
    item.weekOffset = null;
  } else {
    item.dayIndex = Number(dayVal);
    item.weekOffset = appData.weekOffset;
  }

  if (item.progress === 100 && appData.autoQueue) {
    const nextEp = getNextEpisodeLabel(item.ep);
    if (nextEp) item.ep = nextEp;
  }

  saveData();
  closeModals();
  renderWeek();
  renderBacklog();
  renderDashboard();
  renderNotifications();
  if (!document.getElementById("view-stats").classList.contains("hidden")) {
    renderStats();
  }
});

document.getElementById("det-watched-btn").addEventListener("click", () => {
  const item = appData.items.find((x) => String(x.id) === String(selectedItemId));
  if (!item) return;

  item.progress = 100;
  if (appData.autoQueue) {
    const nextEp = getNextEpisodeLabel(item.ep);
    if (nextEp) item.ep = nextEp;
  }

  saveData();
  closeModals();
  renderWeek();
  renderBacklog();
  renderDashboard();
  renderNotifications();
  if (!document.getElementById("view-stats").classList.contains("hidden")) {
    renderStats();
  }
});

document.getElementById("det-delete-btn").addEventListener("click", () => {
  if (!selectedItemId) return;
  appData.items = appData.items.filter((x) => String(x.id) !== String(selectedItemId));
  saveData();
  closeModals();
  renderWeek();
  renderBacklog();
  renderDashboard();
  renderNotifications();
  if (!document.getElementById("view-stats").classList.contains("hidden")) {
    renderStats();
  }
});

document.getElementById("add-item-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("add-title").value.trim();
  if (!title) return;

  const dayVal = document.getElementById("add-day").value;
  const isBacklog = dayVal === "backlog";

  appData.items.push({
    id: "custom_" + Date.now(),
    title,
    ep: document.getElementById("add-ep").value.trim() || "S1 E1",
    platform: document.getElementById("add-platform").value,
    genre: document.getElementById("add-genre").value,
    mood: document.getElementById("add-mood").value,
    runtime: Math.max(1, Number(document.getElementById("add-runtime").value) || 45),
    time: document.getElementById("add-time").value.trim(),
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
  closeModals();
  renderWeek();
  renderBacklog();
  renderDashboard();
  renderNotifications();
});

["backlog-genre-filter", "backlog-runtime-filter", "backlog-mood-filter"].forEach((id) => {
  document.getElementById(id).addEventListener("change", renderBacklog);
});

document.getElementById("save-settings-btn").addEventListener("click", () => {
  const nextName = document.getElementById("setting-name").value.trim();
  appData.profileName = nextName || "Tess";
  appData.reminders = document.getElementById("setting-reminders").checked;
  appData.autoQueue = document.getElementById("setting-autoqueue").checked;
  saveData();
  applyProfileAndTheme();
  renderNotifications();
  showStatus("Preferences saved.", false);
});

// Initial render
applyProfileAndTheme();
renderPlatformFilters();
renderWeek();
renderBacklog();
renderPlatforms();
renderDashboard();
renderNotifications();
