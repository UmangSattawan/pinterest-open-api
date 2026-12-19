import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import {
  FEED_CATEGORIES,
  searchPins,
  searchGifs,
  searchVideos,
  getFeed,
  getPinDetails,
  getRelatedPins,
  getSuggestions,
} from "./pinterest.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set("trust proxy", true);
const PORT = Number(process.env.SERVER_PORT || process.env.PORT) || 26026;

app.use(cors());
app.use(express.json());

const testingDir = path.join(__dirname, "public", "testing");
app.use("/Testing", express.static(testingDir));
app.use("/testing", express.static(testingDir));

app.get("/", (req, res) => {
  const baseUrl = `${req.protocol}://${req.get("host")}`;
  res.json({
    name: "Pinterest Open API",
    version: "1.1.0",
    status: "ok",
    demo: `${baseUrl}/Testing`,
    categories: Object.entries(FEED_CATEGORIES).map(([id, c]) => ({
      id,
      label: c.label,
    })),
    endpoints: {
      health: "GET /health",
      feed: "GET /api/feed?category=all&limit=24&bookmark=",
      search: "GET /api/search?q=cat&limit=20&bookmark=",
      gifs: "GET /api/gifs?q=funny&limit=20&only=false&bookmark=",
      videos: "GET /api/videos?q=cat&limit=20&bookmark=",
      stickers: "GET /api/stickers?q=anime&limit=20&bookmark=",
      pin: "GET /api/pin/:id",
      related: "GET /api/pin/:id/related?q=tags&limit=20&bookmark=",
      suggest: "GET /api/suggest?q=nar",
    },
  });
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

app.get("/api/categories", (_req, res) => {
  res.json({
    categories: Object.entries(FEED_CATEGORIES).map(([id, c]) => ({
      id,
      label: c.label,
    })),
  });
});

app.get("/api/feed", async (req, res) => {
  try {
    const data = await getFeed({
      category: req.query.category || "all",
      limit: req.query.limit,
      bookmark: req.query.bookmark || null,
    });
    res.set("Cache-Control", "s-maxage=120, stale-while-revalidate=300");
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message || "Failed to fetch feed" });
  }
});

app.get("/api/search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) {
    return res.status(400).json({ error: "Missing query parameter 'q'" });
  }
  try {
    const scope = req.query.scope === "videos" ? "videos" : "pins";
    const data = await searchPins({
      query: q,
      limit: req.query.limit,
      bookmark: req.query.bookmark || null,
      scope,
    });
    res.set("Cache-Control", "s-maxage=120, stale-while-revalidate=300");
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message || "Failed to fetch from Pinterest" });
  }
});

app.get("/api/gifs", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) {
    return res.status(400).json({ error: "Missing query parameter 'q'" });
  }
  try {
    const onlyGifs = String(req.query.only || "").toLowerCase() === "true";
    const data = await searchGifs({
      query: q,
      limit: req.query.limit,
      bookmark: req.query.bookmark || null,
      onlyGifs,
    });
    res.set("Cache-Control", "s-maxage=120, stale-while-revalidate=300");
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message || "Failed to fetch GIFs" });
  }
});

app.get("/api/videos", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) {
    return res.status(400).json({ error: "Missing query parameter 'q'" });
  }
  try {
    const data = await searchVideos({
      query: q,
      limit: req.query.limit,
      bookmark: req.query.bookmark || null,
    });
    res.set("Cache-Control", "s-maxage=120, stale-while-revalidate=300");
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message || "Failed to fetch videos" });
  }
});

app.get("/api/stickers", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) {
    return res.status(400).json({ error: "Missing query parameter 'q'" });
  }
  try {
    const data = await searchPins({
      query: `${q} sticker png`,
      limit: req.query.limit,
      bookmark: req.query.bookmark || null,
    });
    res.set("Cache-Control", "s-maxage=120, stale-while-revalidate=300");
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message || "Failed to fetch stickers" });
  }
});

app.get("/api/pin/:id", async (req, res) => {
  const id = String(req.params.id || "").trim();
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    return res.status(400).json({ error: "Invalid pin ID" });
  }
  try {
    const pin = await getPinDetails(id);
    if (!pin) {
      return res.status(404).json({ error: "Pin not found" });
    }
    res.json(pin);
  } catch (err) {
    res.status(502).json({ error: err.message || "Failed to fetch pin details" });
  }
});

app.get("/api/pin/:id/related", async (req, res) => {
  const id = String(req.params.id || "").trim();
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    return res.status(400).json({ error: "Invalid pin ID" });
  }
  try {
    const data = await getRelatedPins({
      pinId: id,
      limit: req.query.limit,
      bookmark: req.query.bookmark || null,
      fallbackQuery: req.query.q || "",
      excludeImage: req.query.exclude || "",
    });
    res.set("Cache-Control", "s-maxage=120, stale-while-revalidate=300");
    res.json(data);
  } catch (err) {
    res.status(400).json({ error: err.message || "Failed to fetch related pins" });
  }
});

app.get("/api/suggest", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) {
    return res.status(400).json({ error: "Missing query parameter 'q'" });
  }
  try {
    const data = await getSuggestions(q);
    res.set("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message || "Failed to fetch suggestions" });
  }
});

app.get("/api/download", async (req, res) => {
  const rawUrl = String(req.query.url || "").trim();
  if (!rawUrl) {
    return res.status(400).json({ error: "Missing query parameter 'url'" });
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: "Invalid URL" });
  }
  if (!/(^|\.)pinimg\.com$/i.test(parsed.hostname)) {
    return res.status(403).json({ error: "Only pinimg.com media URLs are allowed" });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(25000),
    });
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: `Upstream HTTP ${upstream.status}` });
    }
    const ct = upstream.headers.get("content-type") || "application/octet-stream";
    const fallbackExt = ct.includes("mp4")
      ? ".mp4"
      : ct.includes("gif")
      ? ".gif"
      : ct.includes("webp")
      ? ".webp"
      : ct.includes("png")
      ? ".png"
      : ".jpg";
    const rawName = String(req.query.filename || `pin-${Date.now()}${fallbackExt}`)
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 80);
    const filename = rawName.includes(".") ? rawName : `${rawName}${fallbackExt}`;

    res.setHeader("Content-Type", ct);
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (err) {
    res.status(502).json({ error: err.message || "Download failed" });
  }
});

app.get(["/Testing", "/Testing/", "/testing", "/testing/"], (_req, res) => {
  res.sendFile(path.join(testingDir, "index.html"));
});

export default app;

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun && !process.env.VERCEL) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Pinterest Open API listening on http://0.0.0.0:${PORT}`);
  });
}
