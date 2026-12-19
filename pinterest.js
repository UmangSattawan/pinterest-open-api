const PINTEREST_BASE = "https://in.pinterest.com";

const BASE_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "application/json, text/javascript, */*; q=0.01",
  "Accept-Language": "en-US,en;q=0.9",
  "X-Requested-With": "XMLHttpRequest",
};

export const FEED_CATEGORIES = {
  all: { label: "For You", query: "trending aesthetic photography memes design" },
  memes: { label: "Memes", query: "funny viral meme" },
  gifs: { label: "GIFs", query: "funny reaction gif", scope: "pins", mode: "gif" },
  stickers: { label: "Stickers", query: "cute funny sticker png" },
  videos: { label: "Videos", query: "satisfying funny aesthetic", scope: "videos" },
  design: { label: "Design", query: "graphic design poster typography" },
  ui: { label: "UI / UX", query: "mobile app ui ux web design" },
  wallpaper: { label: "Wallpapers", query: "4k dark aesthetic wallpaper" },
  aesthetic: { label: "Aesthetic", query: "minimalist moody aesthetic photo" },
  anime: { label: "Anime", query: "anime art aesthetic wallpaper" },
  photography: { label: "Photography", query: "cinematic street portrait photography" },
  quotes: { label: "Quotes", query: "minimalist aesthetic quotes" },
  gaming: { label: "Gaming", query: "gaming setup desk aesthetic" },
  cars: { label: "Cars", query: "supercar night photography" },
};

function getVideoCandidates(hlsUrl) {
  if (!hlsUrl || typeof hlsUrl !== "string") return [];
  if (hlsUrl.endsWith(".mp4")) return [hlsUrl];

  const candidates = [];
  if (hlsUrl.includes("/videos/iht/hls/") && hlsUrl.endsWith(".m3u8")) {
    const base = hlsUrl.replace("/videos/iht/hls/", "/videos/iht/expMp4/").replace(/\.m3u8$/, "");
    candidates.push(
      `${base}_720w.mp4`,
      `${base}_t4.mp4`,
      `${base}_t1.mp4`,
      hlsUrl.replace("/videos/iht/hls/", "/videos/iht/720p/").replace(/\.m3u8$/, ".mp4")
    );
  } else if (hlsUrl.includes("/videos/mc/hls/") && hlsUrl.endsWith(".m3u8")) {
    candidates.push(
      hlsUrl.replace("/videos/mc/hls/", "/videos/mc/720p/").replace(/\.m3u8$/, ".mp4"),
      hlsUrl.replace("/videos/mc/hls/", "/videos/mc/expMp4/").replace(/\.m3u8$/, "_720w.mp4"),
      hlsUrl.replace("/videos/mc/hls/", "/videos/mc/expMp4/").replace(/\.m3u8$/, "_t4.mp4")
    );
  } else {
    candidates.push(hlsUrl);
  }
  return candidates;
}

function toDirectMp4(hlsUrl) {
  return getVideoCandidates(hlsUrl)[0] || null;
}

function safeStr(val) {
  return typeof val === "string" ? val.trim() : "";
}

function formatPin(pin) {
  if (!pin || !pin.id || pin.is_promoted) return null;

  const images = pin.images || {};
  const orig = images.orig || images["736x"] || images["474x"] || {};
  const medium = images["474x"] || images["236x"] || orig;
  const thumb = images["236x"] || images["170x"] || medium;

  const videoList = pin.videos?.video_list || {};
  const video =
    videoList.V_720P ||
    videoList.V_HLSV4 ||
    videoList.V_HLSV3_MOBILE ||
    Object.values(videoList)[0] ||
    null;

  const rawVideoUrl = video?.url || null;
  const videoCandidates = getVideoCandidates(rawVideoUrl);
  const mp4Url = videoCandidates[0] || null;
  const hlsUrl = rawVideoUrl && rawVideoUrl.endsWith(".m3u8") ? rawVideoUrl : null;

  const origUrl = orig.url || null;
  const isGif =
    Boolean(pin.is_gif) ||
    (typeof origUrl === "string" && origUrl.toLowerCase().includes(".gif"));
  const isVideo = Boolean(rawVideoUrl) || Boolean(pin.is_video);

  const rawTags = Array.isArray(pin.pin_join?.visual_annotation)
    ? pin.pin_join.visual_annotation
    : [];
  const tags = rawTags
    .filter((t) => typeof t === "string" && t.trim().length > 0 && t.length <= 42)
    .slice(0, 6);

  const title = safeStr(pin.title) || safeStr(pin.grid_title);
  const description = safeStr(pin.description) || safeStr(pin.closeup_description);
  const alt = safeStr(pin.auto_alt_text) || safeStr(pin.seo_alt_text);

  const width = Number(orig.width || medium.width || 0) || null;
  const height = Number(orig.height || medium.height || 0) || null;

  return {
    id: String(pin.id),
    title,
    description,
    alt,
    type: isVideo ? "video" : isGif ? "gif" : "image",
    url: `${PINTEREST_BASE}/pin/${pin.id}/`,
    image: origUrl,
    medium: medium.url || origUrl,
    thumbnail: thumb.url || medium.url || origUrl,
    width,
    height,
    video: mp4Url,
    videoCandidates,
    hls: hlsUrl,
    dominantColor: pin.dominant_color || null,
    tags,
    creator: pin.pinner
      ? {
          username: pin.pinner.username || "",
          fullName: pin.pinner.full_name || "",
          avatar: pin.pinner.image_small_url || null,
        }
      : null,
    board: pin.board?.name || null,
    createdAt: pin.created_at || null,
  };
}

async function fetchPinterestResource(resourcePath, sourceUrl, options, handler) {
  const url = new URL(`${PINTEREST_BASE}${resourcePath}`);
  url.searchParams.set("source_url", sourceUrl);
  url.searchParams.set("data", JSON.stringify({ options, context: {} }));

  const res = await fetch(url.toString(), {
    headers: {
      ...BASE_HEADERS,
      "X-Pinterest-PWS-Handler": handler,
      Referer: `${PINTEREST_BASE}${sourceUrl}`,
    },
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) {
    throw new Error(`Pinterest responded with HTTP ${res.status}`);
  }

  return res.json();
}

export async function searchPins({
  query,
  limit = 20,
  bookmark = null,
  scope = "pins",
  prioritizeGifs = false,
}) {
  const safeScope = scope === "videos" ? "videos" : "pins";
  const pageSize = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const options = {
    query,
    scope: safeScope,
    page_size: pageSize,
  };
  if (bookmark) {
    options.bookmarks = [bookmark];
  }

  const encoded = encodeURIComponent(query);
  const json = await fetchPinterestResource(
    "/resource/BaseSearchResource/get/",
    `/search/${safeScope}/?q=${encoded}`,
    options,
    "www/search/[scope].js"
  );

  const rr = json?.resource_response || {};
  const results = Array.isArray(rr.data?.results) ? rr.data.results : [];
  let items = results.map(formatPin).filter((p) => p && (p.image || p.video));

  if (prioritizeGifs) {
    const gifs = items.filter((p) => p.type === "gif");
    const rest = items.filter((p) => p.type !== "gif");
    items = [...gifs, ...rest];
  }

  if (items.length > pageSize) {
    items = items.slice(0, pageSize);
  }

  return {
    query,
    scope: safeScope,
    count: items.length,
    bookmark: rr.bookmark && rr.bookmark !== "-end-" ? rr.bookmark : null,
    items,
  };
}

export async function searchGifs({ query, limit = 20, bookmark = null, onlyGifs = false }) {
  const q = /\bgif\b/i.test(query) ? query : `${query} gif`;
  const data = await searchPins({
    query: q,
    limit: onlyGifs ? Math.max(Number(limit) || 20, 40) : limit,
    bookmark,
    prioritizeGifs: true,
  });

  if (onlyGifs) {
    const filtered = data.items.filter((p) => p.type === "gif");
    if (filtered.length > 0) {
      data.items = filtered.slice(0, Math.min(Math.max(Number(limit) || 20, 1), 50));
      data.count = data.items.length;
    }
  }
  return data;
}

export async function searchVideos({ query, limit = 20, bookmark = null }) {
  return searchPins({
    query,
    limit,
    bookmark,
    scope: "videos",
  });
}

export async function getFeed({ category = "all", limit = 24, bookmark = null }) {
  const key = String(category || "all").toLowerCase();
  const cat = FEED_CATEGORIES[key] || FEED_CATEGORIES.all;
  if (cat.mode === "gif") {
    const res = await searchGifs({ query: cat.query, limit, bookmark });
    return { category: key, label: cat.label, ...res };
  }
  const res = await searchPins({
    query: cat.query,
    limit,
    bookmark,
    scope: cat.scope || "pins",
  });
  return { category: key, label: cat.label, ...res };
}

export async function getPinDetails(pinId) {
  const options = {
    id: String(pinId),
    field_set_key: "detailed",
  };

  const json = await fetchPinterestResource(
    "/resource/PinResource/get/",
    `/pin/${pinId}/`,
    options,
    "www/pin/[id].js"
  );

  const data = json?.resource_response?.data;
  if (!data) return null;

  return formatPin(data);
}

export async function getRelatedPins({
  pinId,
  limit = 20,
  bookmark = null,
  fallbackQuery = "",
  excludeImage = "",
}) {
  const pageSize = Math.min(Math.max(Number(limit) || 20, 1), 50);

  // Native Pinterest RelatedPinFeedResource works for numeric pin IDs
  if (/^\d+$/.test(String(pinId))) {
    const options = {
      pin: String(pinId),
      add_vase: true,
      page_size: pageSize,
    };
    if (bookmark) {
      options.bookmarks = [bookmark];
    }

    const json = await fetchPinterestResource(
      "/resource/RelatedPinFeedResource/get/",
      `/pin/${pinId}/`,
      options,
      "www/pin/[id].js"
    );

    const rr = json?.resource_response || {};
    const results = Array.isArray(rr.data) ? rr.data : [];
    const items = results.map(formatPin).filter((p) => p && (p.image || p.video));

    return {
      pinId: String(pinId),
      source: "native",
      count: items.length,
      bookmark: rr.bookmark && rr.bookmark !== "-end-" ? rr.bookmark : null,
      items,
    };
  }

  // Logged-out search returns encrypted e1_... IDs that Pinterest's RelatedPinFeedResource rejects (404).
  // Use visual_annotation / query fallback to fetch visually related pins directly from Pinterest search.
  const q = String(fallbackQuery || "").trim();
  if (!q) {
    throw new Error(
      "Encrypted pin IDs (e1_...) require query parameter 'q' (e.g. from pin tags/title) for related pins."
    );
  }

  const res = await searchPins({ query: q, limit: pageSize, bookmark });
  const items = res.items.filter(
    (p) => p.id !== String(pinId) && (!excludeImage || p.image !== excludeImage)
  );

  return {
    pinId: String(pinId),
    source: "visual-tags",
    query: q,
    count: items.length,
    bookmark: res.bookmark,
    items,
  };
}

export async function getSuggestions(query) {
  const options = {
    term: query,
    pin_scope: "pins",
  };

  const json = await fetchPinterestResource(
    "/resource/AdvancedTypeaheadResource/get/",
    "/",
    options,
    "www/index.js"
  );

  const items = json?.resource_response?.data?.items || [];
  return {
    query,
    suggestions: items
      .filter((it) => it && typeof it.query === "string")
      .map((it) => it.query),
  };
}
