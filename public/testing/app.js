const CATEGORIES = [
  { id: "all", label: "For You" },
  { id: "memes", label: "Memes" },
  { id: "gifs", label: "GIFs" },
  { id: "stickers", label: "Stickers" },
  { id: "videos", label: "Videos" },
  { id: "design", label: "Design" },
  { id: "ui", label: "UI / UX" },
  { id: "wallpaper", label: "Wallpapers" },
  { id: "aesthetic", label: "Aesthetic" },
  { id: "anime", label: "Anime" },
  { id: "photography", label: "Photography" },
  { id: "quotes", label: "Quotes" },
  { id: "gaming", label: "Gaming" },
  { id: "cars", label: "Cars" },
];

const state = {
  view: "feed", // "feed" | "search"
  category: "all",
  query: "",
  searchMode: "all", // "all" | "gifs" | "videos" | "stickers"
  bookmark: null,
  items: [],
  loading: false,
  loadingMore: false,
  activeRequestId: 0,
  colCount: getColCount(),
  modalHistory: [],
  currentPin: null,
  suggestTimer: null,
  suggestIndex: -1,
  suggestions: [],
  toastTimer: null,
};

const els = {
  brandBtn: document.getElementById("brand-btn"),
  searchForm: document.getElementById("search-form"),
  searchInput: document.getElementById("search-input"),
  searchClear: document.getElementById("search-clear"),
  suggestList: document.getElementById("suggest-list"),
  docsBtn: document.getElementById("docs-btn"),
  themeBtn: document.getElementById("theme-btn"),
  themeMeta: document.getElementById("theme-meta"),
  chipsContainer: document.getElementById("chips-container"),
  feedTitle: document.getElementById("feed-title"),
  feedMeta: document.getElementById("feed-meta"),
  modeSwitch: document.getElementById("mode-switch"),
  errorBanner: document.getElementById("error-banner"),
  errorText: document.getElementById("error-text"),
  retryBtn: document.getElementById("retry-btn"),
  grid: document.getElementById("masonry-grid"),
  skeletonGrid: document.getElementById("skeleton-grid"),
  emptyState: document.getElementById("empty-state"),
  resetBtn: document.getElementById("reset-btn"),
  sentinel: document.getElementById("scroll-sentinel"),
  loadMoreBtn: document.getElementById("load-more-btn"),
  moreSpinner: document.getElementById("more-spinner"),
  pinModal: document.getElementById("pin-modal"),
  modalScroll: document.getElementById("modal-scroll"),
  modalBack: document.getElementById("modal-back"),
  modalClose: document.getElementById("modal-close"),
  modalTypeBadge: document.getElementById("modal-type-badge"),
  modalMedia: document.getElementById("modal-media"),
  modalCopy: document.getElementById("modal-copy"),
  modalDownload: document.getElementById("modal-download"),
  modalSource: document.getElementById("modal-source"),
  modalTitle: document.getElementById("modal-title"),
  modalDesc: document.getElementById("modal-desc"),
  modalMetaRow: document.getElementById("modal-meta-row"),
  modalCreator: document.getElementById("modal-creator"),
  modalTags: document.getElementById("modal-tags"),
  relatedGrid: document.getElementById("related-grid"),
  relatedStatus: document.getElementById("related-status"),
  relatedMoreBtn: document.getElementById("related-more-btn"),
  docsModal: document.getElementById("docs-modal"),
  docsClose: document.getElementById("docs-close"),
  docsBody: document.getElementById("docs-body"),
  toast: document.getElementById("toast"),
};

function getColCount() {
  const w = window.innerWidth;
  if (w >= 1536) return 6;
  if (w >= 1200) return 5;
  if (w >= 900) return 4;
  if (w >= 640) return 3;
  return 2;
}

function getRatio(pin) {
  if (pin.width && pin.height && pin.width > 0 && pin.height > 0) {
    const r = pin.width / pin.height;
    return Math.min(Math.max(r, 0.56), 1.75);
  }
  return 0.78;
}

function showToast(msg) {
  clearTimeout(state.toastTimer);
  els.toast.textContent = msg;
  els.toast.classList.remove("hidden");
  state.toastTimer = setTimeout(() => {
    els.toast.classList.add("hidden");
  }, 1800);
}

async function copyText(text, label = "Copied to clipboard") {
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
  } catch {
    showToast("Copy failed");
  }
}

/* Theme */
function initTheme() {
  const saved = localStorage.getItem("pinopen-theme");
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const theme = saved || (prefersDark ? "dark" : "light");
  applyTheme(theme);
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  els.themeMeta.setAttribute("content", theme === "dark" ? "#0f0f10" : "#ffffff");
  localStorage.setItem("pinopen-theme", theme);
}

/* Masonry Helper */
function createColumns(container, count) {
  container.innerHTML = "";
  const cols = [];
  const heights = [];
  for (let i = 0; i < count; i++) {
    const col = document.createElement("div");
    col.className = "masonry-col";
    container.appendChild(col);
    cols.push(col);
    heights.push(0);
  }
  return { cols, heights };
}

function shortestColIndex(heights) {
  let minIdx = 0;
  for (let i = 1; i < heights.length; i++) {
    if (heights[i] < heights[minIdx]) minIdx = i;
  }
  return minIdx;
}

function createPinCard(pin, onOpen) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "pin-card";
  card.setAttribute("aria-label", pin.title || pin.alt || "Open pin");

  const media = document.createElement("div");
  media.className = "pin-media";
  const ratio = getRatio(pin);
  media.style.aspectRatio = String(ratio);
  if (pin.dominantColor) {
    media.style.backgroundColor = pin.dominantColor;
  }

  const img = document.createElement("img");
  img.className = "pin-img";
  img.src = pin.medium || pin.image || pin.thumbnail || "";
  img.alt = pin.title || pin.alt || "";
  img.loading = "lazy";
  img.decoding = "async";
  img.addEventListener("load", () => img.classList.add("loaded"));
  img.addEventListener("error", () => {
    if (pin.image && img.src !== pin.image) {
      img.src = pin.image;
    } else {
      img.classList.add("loaded");
    }
  });
  media.appendChild(img);

  if (pin.type === "video" || pin.type === "gif") {
    const badge = document.createElement("span");
    badge.className = "pin-badge";
    badge.textContent = pin.type === "video" ? "MP4" : "GIF";
    media.appendChild(badge);
  }

  const hover = document.createElement("div");
  hover.className = "pin-hover";
  const copyBtn = document.createElement("span");
  copyBtn.className = "pin-quick-copy";
  copyBtn.role = "button";
  copyBtn.tabIndex = 0;
  copyBtn.textContent = "Copy";
  copyBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    copyText(pin.video || pin.image || pin.url, "Media URL copied");
  });
  hover.appendChild(copyBtn);
  media.appendChild(hover);

  card.appendChild(media);

  const label = pin.title || "";
  const creator = pin.creator?.fullName || pin.creator?.username || "";
  if (label || creator) {
    const caption = document.createElement("div");
    caption.className = "pin-caption";
    if (label) {
      const t = document.createElement("p");
      t.className = "pin-title";
      t.textContent = label;
      caption.appendChild(t);
    } else {
      const c = document.createElement("span");
      c.className = "pin-creator";
      c.textContent = creator;
      caption.appendChild(c);
    }
    card.appendChild(caption);
  }

  card.addEventListener("click", () => onOpen(pin));
  return card;
}

let mainCols = createColumns(els.grid, state.colCount);

function renderAllItems() {
  state.colCount = getColCount();
  mainCols = createColumns(els.grid, state.colCount);
  appendItemsToGrid(state.items);
}

function appendItemsToGrid(items) {
  for (const pin of items) {
    const idx = shortestColIndex(mainCols.heights);
    const card = createPinCard(pin, (p) => openPinModal(p, false));
    mainCols.cols[idx].appendChild(card);
    mainCols.heights[idx] += 1 / getRatio(pin) + 0.14;
  }
}

function renderSkeletons(show) {
  if (!show) {
    els.skeletonGrid.classList.add("hidden");
    els.skeletonGrid.innerHTML = "";
    return;
  }
  const count = getColCount();
  const { cols, heights } = createColumns(els.skeletonGrid, count);
  const ratios = [0.7, 1.0, 0.62, 0.85, 1.25, 0.72, 0.9, 0.66, 1.15, 0.75, 0.8, 0.64];
  for (let i = 0; i < count * 3; i++) {
    const idx = shortestColIndex(heights);
    const sk = document.createElement("div");
    sk.className = "skeleton-card";
    const r = ratios[i % ratios.length];
    sk.style.aspectRatio = String(r);
    cols[idx].appendChild(sk);
    heights[idx] += 1 / r + 0.1;
  }
  els.skeletonGrid.classList.remove("hidden");
}

/* Chips & Bottom Nav */
function renderChips() {
  els.chipsContainer.innerHTML = "";
  for (const cat of CATEGORIES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip" + (state.view === "feed" && state.category === cat.id ? " active" : "");
    btn.textContent = cat.label;
    btn.addEventListener("click", () => selectCategory(cat.id));
    els.chipsContainer.appendChild(btn);
  }
}

function syncNavState() {
  els.chipsContainer.querySelectorAll(".chip").forEach((btn, i) => {
    const active = state.view === "feed" && CATEGORIES[i]?.id === state.category;
    btn.classList.toggle("active", active);
  });
  document.querySelectorAll(".bottom-nav .nav-item").forEach((btn) => {
    const nav = btn.dataset.nav;
    const active = state.view === "feed" && state.category === nav;
    btn.classList.toggle("active", active);
  });
  els.modeSwitch.classList.toggle("hidden", state.view !== "search");
  els.modeSwitch.querySelectorAll(".mode-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === state.searchMode);
  });
}

/* Fetching */
function buildEndpoint(bookmark) {
  const params = new URLSearchParams();
  params.set("limit", "24");
  if (bookmark) params.set("bookmark", bookmark);

  if (state.view === "feed") {
    params.set("category", state.category);
    return `/api/feed?${params.toString()}`;
  }

  params.set("q", state.query);
  if (state.searchMode === "gifs") return `/api/gifs?${params.toString()}`;
  if (state.searchMode === "videos") return `/api/videos?${params.toString()}`;
  if (state.searchMode === "stickers") return `/api/stickers?${params.toString()}`;
  return `/api/search?${params.toString()}`;
}

function updateHeading() {
  if (state.view === "feed") {
    const cat = CATEGORIES.find((c) => c.id === state.category);
    els.feedTitle.textContent = cat ? cat.label : "For You";
  } else {
    els.feedTitle.textContent = state.query;
  }
  els.feedMeta.textContent = state.items.length > 0 ? `${state.items.length} pins` : "";
}

async function loadData({ append = false } = {}) {
  const reqId = ++state.activeRequestId;

  if (append) {
    if (!state.bookmark || state.loadingMore || state.loading) return;
    state.loadingMore = true;
    els.loadMoreBtn.classList.add("hidden");
    els.moreSpinner.classList.remove("hidden");
  } else {
    state.loading = true;
    state.loadingMore = false;
    state.bookmark = null;
    state.items = [];
    mainCols = createColumns(els.grid, getColCount());
    els.grid.classList.add("hidden");
    els.emptyState.classList.add("hidden");
    els.errorBanner.classList.add("hidden");
    els.loadMoreBtn.classList.add("hidden");
    els.moreSpinner.classList.add("hidden");
    renderSkeletons(true);
    updateHeading();
  }

  try {
    const res = await fetch(buildEndpoint(append ? state.bookmark : null));
    const data = await res.json();
    if (reqId !== state.activeRequestId) return;
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

    const fresh = Array.isArray(data.items) ? data.items : [];
    state.bookmark = data.bookmark || null;

    if (append) {
      const seen = new Set(state.items.map((p) => p.image || p.id));
      const unique = fresh.filter((p) => !seen.has(p.image || p.id));
      state.items.push(...unique);
      appendItemsToGrid(unique);
    } else {
      state.items = fresh;
      renderSkeletons(false);
      els.grid.classList.remove("hidden");
      if (fresh.length === 0) {
        els.emptyState.classList.remove("hidden");
      } else {
        appendItemsToGrid(fresh);
      }
    }

    updateHeading();
    els.loadMoreBtn.classList.toggle("hidden", !state.bookmark);
  } catch (err) {
    if (reqId !== state.activeRequestId) return;
    renderSkeletons(false);
    els.grid.classList.remove("hidden");
    els.errorText.textContent = err.message || "Could not load pins from Pinterest.";
    els.errorBanner.classList.remove("hidden");
  } finally {
    if (reqId === state.activeRequestId) {
      state.loading = false;
      state.loadingMore = false;
      els.moreSpinner.classList.add("hidden");
    }
  }
}

function selectCategory(id) {
  state.view = "feed";
  state.category = id;
  state.query = "";
  els.searchInput.value = "";
  els.searchClear.classList.add("hidden");
  closeSuggestions();
  syncNavState();
  window.scrollTo({ top: 0, behavior: "instant" });
  loadData({ append: false });
}

function runSearch(q, mode = state.searchMode) {
  const clean = String(q || "").trim();
  if (!clean) {
    selectCategory("all");
    return;
  }
  state.view = "search";
  state.query = clean;
  state.searchMode = mode;
  els.searchInput.value = clean;
  els.searchClear.classList.remove("hidden");
  closeSuggestions();
  syncNavState();
  window.scrollTo({ top: 0, behavior: "instant" });
  loadData({ append: false });
}

/* Suggestions */
function closeSuggestions() {
  state.suggestions = [];
  state.suggestIndex = -1;
  els.suggestList.classList.add("hidden");
  els.suggestList.innerHTML = "";
  els.searchInput.setAttribute("aria-expanded", "false");
}

function renderSuggestions(list) {
  state.suggestions = list;
  state.suggestIndex = -1;
  els.suggestList.innerHTML = "";
  if (!list.length) {
    closeSuggestions();
    return;
  }

  list.slice(0, 8).forEach((term, idx) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "suggest-item";
    btn.role = "option";
    btn.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span></span>`;
    btn.querySelector("span").textContent = term;
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      runSearch(term, state.view === "search" ? state.searchMode : "all");
    });
    btn.dataset.index = String(idx);
    li.appendChild(btn);
    els.suggestList.appendChild(li);
  });

  els.suggestList.classList.remove("hidden");
  els.searchInput.setAttribute("aria-expanded", "true");
}

async function fetchSuggestions(q) {
  try {
    const res = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`);
    if (!res.ok) return;
    const data = await res.json();
    if (els.searchInput.value.trim() !== q) return;
    renderSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
  } catch {
    // silent autocomplete failure
  }
}

/* Pin Modal & Related Recommendations */
let activeHls = null;

function stopModalVideo() {
  if (activeHls) {
    activeHls.destroy();
    activeHls = null;
  }
  const vid = els.modalMedia.querySelector("video");
  if (vid) {
    vid.pause();
    vid.removeAttribute("src");
    vid.load();
  }
}

function attachVideoPlayer(video, pin) {
  const candidates = [];
  if (Array.isArray(pin.videoCandidates)) {
    for (const u of pin.videoCandidates) {
      if (u && u.endsWith(".mp4") && !candidates.includes(u)) candidates.push(u);
    }
  }
  if (pin.video && pin.video.endsWith(".mp4") && !candidates.includes(pin.video)) {
    candidates.push(pin.video);
  }
  const hlsUrl = pin.hls || (pin.video && pin.video.endsWith(".m3u8") ? pin.video : null);

  const fallbackToPoster = () => {
    if (activeHls) {
      activeHls.destroy();
      activeHls = null;
    }
    const img = document.createElement("img");
    img.src = pin.image || pin.medium || "";
    img.alt = pin.title || pin.alt || "Video preview";
    els.modalMedia.innerHTML = "";
    els.modalMedia.appendChild(img);
  };

  const tryHls = () => {
    if (!hlsUrl) {
      fallbackToPoster();
      return;
    }
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = hlsUrl;
      video.addEventListener("error", fallbackToPoster, { once: true });
      video.load();
      video.play().catch(() => {});
      return;
    }
    if (window.Hls && window.Hls.isSupported()) {
      const hls = new window.Hls({ enableWorker: true, maxBufferLength: 15 });
      activeHls = hls;
      hls.loadSource(hlsUrl);
      hls.attachMedia(video);
      hls.on(window.Hls.Events.ERROR, (_e, data) => {
        if (data?.fatal) fallbackToPoster();
      });
      return;
    }
    fallbackToPoster();
  };

  let idx = 0;
  const tryNextMp4 = () => {
    if (idx >= candidates.length) {
      tryHls();
      return;
    }
    const url = candidates[idx++];
    video.src = url;
    video.addEventListener("error", tryNextMp4, { once: true });
    video.play().catch(() => {});
  };

  tryNextMp4();
}

let relatedCols = null;
let relatedBookmark = null;
let relatedQuery = "";
let relatedPinId = null;

async function loadRelatedPins(pin, { append = false } = {}) {
  if (append) {
    if (!relatedBookmark || !relatedPinId) return;
    els.relatedMoreBtn.classList.add("hidden");
    els.relatedStatus.textContent = "Loading more…";
    els.relatedStatus.classList.remove("hidden");
  } else {
    relatedBookmark = null;
    relatedPinId = pin.id;
    relatedQuery =
      (pin.tags && pin.tags[0]) ||
      (pin.title ? pin.title.split(" ").slice(0, 5).join(" ") : "") ||
      (pin.alt ? pin.alt.split(" ").slice(0, 5).join(" ") : "") ||
      state.query ||
      "aesthetic";

    const relColsCount = window.innerWidth >= 900 ? 4 : window.innerWidth >= 640 ? 3 : 2;
    relatedCols = createColumns(els.relatedGrid, relColsCount);
    els.relatedMoreBtn.classList.add("hidden");
    els.relatedStatus.textContent = "Loading recommendations…";
    els.relatedStatus.classList.remove("hidden");
  }

  const params = new URLSearchParams({
    q: relatedQuery,
    limit: "16",
    exclude: pin.image || "",
  });
  if (append && relatedBookmark) {
    params.set("bookmark", relatedBookmark);
  }

  try {
    const res = await fetch(`/api/pin/${encodeURIComponent(pin.id)}/related?${params.toString()}`);
    const data = await res.json();
    if (state.currentPin?.id !== pin.id) return;
    if (!res.ok) throw new Error(data.error || "Could not load related pins");

    const items = Array.isArray(data.items) ? data.items : [];
    relatedBookmark = data.bookmark || null;

    if (!append && !items.length) {
      els.relatedStatus.textContent = "No related pins found.";
      return;
    }

    els.relatedStatus.classList.add("hidden");
    for (const p of items) {
      const idx = shortestColIndex(relatedCols.heights);
      const card = createPinCard(p, (nextPin) => openPinModal(nextPin, true));
      relatedCols.cols[idx].appendChild(card);
      relatedCols.heights[idx] += 1 / getRatio(p) + 0.14;
    }
    els.relatedMoreBtn.classList.toggle("hidden", !relatedBookmark);
  } catch {
    if (state.currentPin?.id !== pin.id) return;
    els.relatedStatus.textContent = "Could not load recommendations right now.";
    els.relatedMoreBtn.classList.add("hidden");
  }
}

function openPinModal(pin, pushHistory = false) {
  if (pushHistory && state.currentPin) {
    state.modalHistory.push(state.currentPin);
  } else if (!pushHistory) {
    state.modalHistory = [];
  }

  state.currentPin = pin;
  stopModalVideo();
  els.modalBack.classList.toggle("hidden", state.modalHistory.length === 0);

  const mediaUrl = pin.video || pin.image || pin.medium || "";
  els.modalTypeBadge.textContent =
    pin.type === "video" ? "MP4 Video" : pin.type === "gif" ? "GIF" : "Image";

  els.modalMedia.innerHTML = "";
  if (pin.type === "video" && (pin.hls || pin.video)) {
    const video = document.createElement("video");
    video.poster = pin.image || pin.medium || "";
    video.controls = true;
    video.autoplay = true;
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    els.modalMedia.appendChild(video);
    attachVideoPlayer(video, pin);
  } else {
    const img = document.createElement("img");
    img.src = pin.image || pin.medium || "";
    img.alt = pin.title || pin.alt || "Pin image";
    els.modalMedia.appendChild(img);
  }

  const ext = pin.type === "video" ? "mp4" : pin.type === "gif" ? "gif" : "jpg";
  const safeName = (pin.title || "pinopen-" + pin.id.slice(-8))
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 48);
  const downloadTarget = pin.video || pin.image || pin.medium || "";

  els.modalCopy.onclick = () => copyText(mediaUrl, "Original media URL copied");
  els.modalDownload.href = `/api/download?url=${encodeURIComponent(downloadTarget)}&filename=${encodeURIComponent(safeName + "." + ext)}`;
  els.modalDownload.setAttribute("download", `${safeName}.${ext}`);
  els.modalDownload.textContent = pin.type === "video" ? "Download MP4" : "Download";
  els.modalSource.href = pin.url || mediaUrl;

  const rawTitle = pin.title || pin.alt || "Untitled pin";
  els.modalTitle.textContent = rawTitle;
  const desc = pin.description && pin.description !== pin.title ? pin.description : "";
  els.modalDesc.textContent = desc;
  els.modalDesc.classList.toggle("hidden", !desc);

  // Cleanly clamp long title/description with a "More" / "Less" toggle
  const oldToggle = els.modalDesc.parentElement.querySelector(".more-toggle");
  if (oldToggle) oldToggle.remove();
  const isLong = rawTitle.length > 72 || desc.length > 90;
  els.modalTitle.classList.toggle("clamped", isLong);
  els.modalDesc.classList.toggle("clamped", isLong && Boolean(desc));
  if (isLong) {
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "more-toggle";
    toggleBtn.textContent = "More";
    toggleBtn.addEventListener("click", () => {
      const expanded = !els.modalTitle.classList.contains("clamped");
      els.modalTitle.classList.toggle("clamped", expanded);
      els.modalDesc.classList.toggle("clamped", expanded && Boolean(desc));
      toggleBtn.textContent = expanded ? "More" : "Less";
    });
    els.modalDesc.insertAdjacentElement("afterend", toggleBtn);
  }

  // Meta
  els.modalMetaRow.innerHTML = "";
  if (pin.width && pin.height) {
    const dim = document.createElement("span");
    dim.textContent = `${pin.width} × ${pin.height}`;
    els.modalMetaRow.appendChild(dim);
  }
  if (pin.dominantColor) {
    const color = document.createElement("span");
    const sw = document.createElement("span");
    sw.className = "color-swatch";
    sw.style.backgroundColor = pin.dominantColor;
    color.appendChild(sw);
    color.appendChild(document.createTextNode(pin.dominantColor));
    els.modalMetaRow.appendChild(color);
  }
  if (pin.board) {
    const b = document.createElement("span");
    b.textContent = `Board: ${pin.board}`;
    els.modalMetaRow.appendChild(b);
  }

  // Creator
  els.modalCreator.innerHTML = "";
  if (pin.creator?.fullName || pin.creator?.username) {
    if (pin.creator.avatar) {
      const av = document.createElement("img");
      av.className = "creator-avatar";
      av.src = pin.creator.avatar;
      av.alt = "";
      els.modalCreator.appendChild(av);
    }
    const textWrap = document.createElement("div");
    textWrap.textContent = pin.creator.fullName || pin.creator.username;
    if (pin.creator.username && pin.creator.fullName) {
      const sub = document.createElement("span");
      sub.className = "creator-sub";
      sub.textContent = `@${pin.creator.username}`;
      textWrap.appendChild(sub);
    }
    els.modalCreator.appendChild(textWrap);
    els.modalCreator.classList.remove("hidden");
  } else {
    els.modalCreator.classList.add("hidden");
  }

  // Tags
  els.modalTags.innerHTML = "";
  if (Array.isArray(pin.tags) && pin.tags.length > 0) {
    for (const tag of pin.tags) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tag-pill";
      btn.textContent = tag;
      btn.addEventListener("click", () => {
        closePinModal();
        runSearch(tag, "all");
      });
      els.modalTags.appendChild(btn);
    }
    els.modalTags.classList.remove("hidden");
  } else {
    els.modalTags.classList.add("hidden");
  }

  els.pinModal.classList.remove("hidden");
  document.body.classList.add("modal-open");
  els.modalScroll.scrollTo({ top: 0, behavior: "instant" });

  loadRelatedPins(pin);
}

function closePinModal() {
  stopModalVideo();
  state.currentPin = null;
  state.modalHistory = [];
  els.pinModal.classList.add("hidden");
  if (els.docsModal.classList.contains("hidden")) {
    document.body.classList.remove("modal-open");
  }
}

/* API Docs Modal */
function openDocsModal() {
  const origin = window.location.origin;
  const endpoints = [
    { path: `/api/feed?category=memes&limit=20`, desc: "Curated category feed (all, memes, gifs, stickers, videos, design, ui, wallpaper, aesthetic, anime)" },
    { path: `/api/search?q=cat%20meme&limit=20`, desc: "Search pins with pagination bookmark" },
    { path: `/api/gifs?q=funny&only=true&limit=20`, desc: "Search animated GIFs (prioritizes .gif URLs)" },
    { path: `/api/videos?q=cat&limit=20`, desc: "Search videos with direct 720p MP4 & HLS URLs" },
    { path: `/api/stickers?q=anime&limit=20`, desc: "Search stickers & transparent PNGs" },
    { path: `/api/pin/{id}/related?q=cat%20meme&limit=16`, desc: "Related recommendations (native for numeric IDs, visual tags fallback for e1_)" },
    { path: `/api/suggest?q=nar`, desc: "Live Pinterest search autocomplete" },
  ];

  els.docsBody.innerHTML = "";
  for (const ep of endpoints) {
    const row = document.createElement("div");
    row.className = "doc-item";
    const left = document.createElement("div");
    const code = document.createElement("code");
    code.textContent = `${origin}${ep.path}`;
    const desc = document.createElement("span");
    desc.className = "doc-desc";
    desc.textContent = ep.desc;
    left.appendChild(code);
    left.appendChild(desc);

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn-secondary";
    copyBtn.textContent = "Copy";
    copyBtn.addEventListener("click", () => copyText(`${origin}${ep.path}`, "Endpoint copied"));

    row.appendChild(left);
    row.appendChild(copyBtn);
    els.docsBody.appendChild(row);
  }

  els.docsModal.classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function closeDocsModal() {
  els.docsModal.classList.add("hidden");
  if (els.pinModal.classList.contains("hidden")) {
    document.body.classList.remove("modal-open");
  }
}

/* Events */
els.brandBtn.addEventListener("click", () => selectCategory("all"));
els.resetBtn.addEventListener("click", () => selectCategory("all"));
els.retryBtn.addEventListener("click", () => loadData({ append: false }));
els.loadMoreBtn.addEventListener("click", () => loadData({ append: true }));
els.relatedMoreBtn.addEventListener("click", () => {
  if (state.currentPin) loadRelatedPins(state.currentPin, { append: true });
});
els.docsBtn.addEventListener("click", openDocsModal);
els.docsClose.addEventListener("click", closeDocsModal);

els.themeBtn.addEventListener("click", () => {
  const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  applyTheme(cur === "dark" ? "light" : "dark");
});

els.searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const val = els.searchInput.value.trim();
  const mode = /\b(video|videos|reel|reels)\b/i.test(val)
    ? "videos"
    : state.view === "search"
    ? state.searchMode
    : "all";
  runSearch(val, mode);
});

els.searchClear.addEventListener("click", () => {
  els.searchInput.value = "";
  els.searchClear.classList.add("hidden");
  closeSuggestions();
  els.searchInput.focus();
});

els.searchInput.addEventListener("input", () => {
  const q = els.searchInput.value.trim();
  els.searchClear.classList.toggle("hidden", !q);
  clearTimeout(state.suggestTimer);
  if (q.length < 2) {
    closeSuggestions();
    return;
  }
  state.suggestTimer = setTimeout(() => fetchSuggestions(q), 180);
});

els.searchInput.addEventListener("keydown", (e) => {
  if (els.suggestList.classList.contains("hidden")) return;
  const items = els.suggestList.querySelectorAll(".suggest-item");
  if (!items.length) return;

  if (e.key === "ArrowDown") {
    e.preventDefault();
    state.suggestIndex = (state.suggestIndex + 1) % items.length;
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    state.suggestIndex = (state.suggestIndex - 1 + items.length) % items.length;
  } else if (e.key === "Escape") {
    closeSuggestions();
    return;
  } else if (e.key === "Enter" && state.suggestIndex >= 0) {
    e.preventDefault();
    runSearch(state.suggestions[state.suggestIndex]);
    return;
  } else {
    return;
  }

  items.forEach((el, idx) => el.classList.toggle("active", idx === state.suggestIndex));
});

els.searchInput.addEventListener("blur", () => {
  setTimeout(closeSuggestions, 120);
});

els.modeSwitch.querySelectorAll(".mode-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    const mode = btn.dataset.mode;
    if (mode === state.searchMode) return;
    state.searchMode = mode;
    syncNavState();
    loadData({ append: false });
  });
});

document.querySelectorAll(".bottom-nav .nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    const nav = btn.dataset.nav;
    if (nav === "search") {
      els.searchInput.focus();
      els.searchInput.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    selectCategory(nav);
  });
});

els.modalClose.addEventListener("click", closePinModal);
els.modalBack.addEventListener("click", () => {
  const prev = state.modalHistory.pop();
  if (prev) openPinModal(prev, false);
});
els.pinModal.addEventListener("click", (e) => {
  if (e.target === els.pinModal) closePinModal();
});
els.docsModal.addEventListener("click", (e) => {
  if (e.target === els.docsModal) closeDocsModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!els.pinModal.classList.contains("hidden")) closePinModal();
    else if (!els.docsModal.classList.contains("hidden")) closeDocsModal();
  }
});

let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const next = getColCount();
    if (next !== state.colCount && state.items.length > 0 && !state.loading) {
      renderAllItems();
    }
  }, 150);
});

const observer = new IntersectionObserver(
  (entries) => {
    if (entries[0]?.isIntersecting && state.bookmark && !state.loading && !state.loadingMore) {
      loadData({ append: true });
    }
  },
  { rootMargin: "420px 0px" }
);
observer.observe(els.sentinel);

/* Init */
initTheme();
renderChips();
syncNavState();
loadData({ append: false });
