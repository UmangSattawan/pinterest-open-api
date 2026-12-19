<div align="center">

![Pinterest Open API Banner](./assets/banner.jpg)

# Pinterest Open API

Lightweight, open-source REST API for Pinterest — **zero auth, zero API keys required**.  
Search **images, memes, GIFs, stickers, direct 720p MP4 / HLS videos**, autocomplete suggestions, and related recommendations.

[![Live API](https://img.shields.io/badge/API-pinopen.vercel.app-E60023?style=flat-square)](https://pinopen.vercel.app)
[![Live Demo](https://img.shields.io/badge/Explorer-%2FTesting-111111?style=flat-square)](https://pinopen.vercel.app/Testing)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](#license)

</div>

---

## Base URLs

| Environment | URL |
|-------------|-----|
| **Production (Vercel)** | `https://pinopen.vercel.app` |
| **Live Web Explorer** | `https://pinopen.vercel.app/Testing` |
| **Local Development** | `http://localhost:26026` |

> Also works on custom ports via `SERVER_PORT` or `PORT`.

---

## Features

- **No auth / no API keys** — drop directly into any web, mobile, or chat app
- **Images, Memes, Stickers, GIFs & Videos** — dedicated endpoints with pagination `bookmark`
- **Direct 720p MP4 + HLS (`.m3u8`)** — automatically resolves both Pinterest `/iht/` and `/mc/` video CDN paths
- **Real `.gif` filtering** — `/api/gifs?only=true` prioritizes animated GIFs
- **Smart related pins** — native `RelatedPinFeedResource` for numeric IDs, visual-tag fallback for encrypted `e1_...` IDs
- **Live autocomplete** — Pinterest search typeahead via `/api/suggest`
- **Built-in download proxy** — `/api/download` restricted strictly to `*.pinimg.com` media URLs
- **Modern responsive explorer UI** — available at `/Testing` (mobile-first, light/dark mode, HLS+MP4 player, related pins pagination)

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/` | API info, categories, and endpoint list |
| `GET` | `/health` | Health check & uptime |
| `GET` | `/Testing` | Live responsive Pinterest explorer UI |
| `GET` | `/api/categories` | List all curated feed categories |
| `GET` | `/api/feed?category=all&limit=24&bookmark=` | Curated feed (`all`, `memes`, `gifs`, `stickers`, `videos`, `design`, `ui`, `wallpaper`, `aesthetic`, `anime`, `photography`, `quotes`, `gaming`, `cars`) |
| `GET` | `/api/search?q=cat&limit=20&bookmark=` | Search pins (images, GIFs, videos) |
| `GET` | `/api/gifs?q=funny&only=true&limit=20&bookmark=` | Search GIFs (`only=true` filters to `.gif` URLs) |
| `GET` | `/api/videos?q=cat&limit=20&bookmark=` | Search videos with direct MP4 & HLS URLs |
| `GET` | `/api/stickers?q=anime&limit=20&bookmark=` | Search stickers & transparent PNGs |
| `GET` | `/api/pin/:id` | Get full pin details |
| `GET` | `/api/pin/:id/related?q=tags&limit=16&bookmark=` | Related / recommended pins |
| `GET` | `/api/suggest?q=nar` | Search autocomplete suggestions |
| `GET` | `/api/download?url=<pinimg_url>&filename=pin.jpg` | Download proxy (`*.pinimg.com` only) |

---

## Quick Examples

### Hosted (`https://pinopen.vercel.app`)

```bash
# Search images / memes
curl "https://pinopen.vercel.app/api/search?q=cat+meme&limit=5"

# Animated GIFs only
curl "https://pinopen.vercel.app/api/gifs?q=funny&only=true&limit=5"

# Videos (direct 720p MP4 + HLS)
curl "https://pinopen.vercel.app/api/videos?q=cat&limit=5"

# Related recommendations
curl "https://pinopen.vercel.app/api/pin/e1_example/related?q=funny+cat+meme&limit=12"

# Autocomplete suggestions
curl "https://pinopen.vercel.app/api/suggest?q=nar"
```

### Localhost (`http://localhost:26026`)

```bash
curl "http://localhost:26026/api/feed?category=memes&limit=10"
curl "http://localhost:26026/api/search?q=aesthetic+wallpaper&limit=10"
```

### JavaScript (`fetch`)

```js
const res = await fetch("https://pinopen.vercel.app/api/search?q=anime+sticker&limit=10");
const data = await res.json();
console.log(data.items); // [{ id, title, type, image, video, hls, tags, ... }]
```

---

## Run Locally

```bash
pnpm install
pnpm start
```

Open:
- API: `http://localhost:26026`
- Explorer UI: `http://localhost:26026/Testing`

---

## Privacy & Open Source

- No user accounts, cookies, tokens, or personal credentials are stored or required.
- Deployment-specific folders (`.vercel`, `node_modules`, `.env*`) are excluded via `.gitignore`.
- Media downloads via `/api/download` are strictly restricted to `*.pinimg.com`.

## Support

If this project helped you, you can support it via UPI:

- **FamApp / UPI:** `notumang@fam`

## License

Released under the [MIT License](./LICENSE).
