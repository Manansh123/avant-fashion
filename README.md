<div align="center">

# AVANT

### The Future of Personal Styling

*A rule-based + AI-powered fashion platform — discover trends, build outfits, manage your digital wardrobe, shop the look, and try it on virtually.*

![Node.js](https://img.shields.io/badge/Node.js-Express%205-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-19%20%2B%20Vite%208-61DAFB?logo=react&logoColor=black)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Cloudinary](https://img.shields.io/badge/Cloudinary-Media-3448C5?logo=cloudinary&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-AI-8E75B2?logo=googlegemini&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-LLM-F55036)
![License](https://img.shields.io/badge/status-in--development-yellow)

</div>

---

## ✦ About

**AVANT** is a full-stack fashion-tech platform built around a simple idea: styling shouldn't be guesswork. It blends editorial design with AI-driven tools so users can discover trends, build complete outfits from scratch, digitize their wardrobe, shop curated looks, and even see how an outfit fits them — before they buy.

The frontend is built with **React 19** (compiled with **Vite 8** into multi-entry ES modules served inside existing HTML pages) in a minimalist editorial aesthetic (black/white, Cormorant Garamond serif + Montserrat sans), while the **Express 5** MVC backend orchestrates multiple AI providers, MongoDB, Cloudinary, rate limiting, and in-memory caching.

---

## ✦ Features

### 🏠 Home
Editorial landing page introducing the AVANT philosophy — "a dialogue between logic and intuition" — with animated stat counters and a tool showcase.

### 📈 Trend Discovery
A GenZ trend matrix (Eclectic Grandpa, Streetwear, Y2K Revival, Old Money, Dark Academia, Gender Fluid, and user-uploaded custom trends) with an AI stylist that generates 5 personalized styling tips per aesthetic.

### 🧵 The Outfit Lab (Build Outfit)
Configure item, color, fabric, aesthetic, occasion, weather, footwear, and gender — AI generates a complete, styled outfit pairing (bottom, footwear, accessories, contrast color logic) and renders an editorial fashion photo of it. Supports single-gender and side-by-side unisex (male + female) generation from the same garment.

### 👗 Digital Wardrobe
A personal gallery of saved looks — upload directly, or sync generated outfits from the Outfit Lab. Full lightbox viewer with keyboard navigation, timestamps, and delete controls. Works for guests (session-only) and logged-in users (persisted to MongoDB + Cloudinary).

### 🛍️ Shop the Look
Cross-platform product search across Amazon, Flipkart, Myntra, Ajio, Nykaa Fashion, TataCliq, Snapdeal, and Meesho — with real pricing, ratings, and review snippets pulled live via Google Shopping data. Auto-populates from items generated in the Outfit Lab.

### 🪞 Virtual Fitting Room (Try-On)
Upload a photo of yourself and a garment (or pick a saved look), and get an AI-composited image of you wearing it — powered by a diffusion-based virtual try-on model. Includes an in-flow "save this look to my wardrobe" option and direct hand-off from the Outfit Lab ("Try This Look On").

### 💬 AVANT Stylist (AI Chatbot)
A floating assistant available site-wide — ask fashion questions, get the trend/color of the day, or upload a photo for a styling read. Powered by Gemini with a dedicated fashion-focused system persona; replies are kept short, practical, and on-topic.

### 🔐 Authentication
Email/password signup & login, plus Google Sign-In (Google Identity Services) with automatic account linking for existing email accounts.

---

## ✦ Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Node.js, Express 5 (MVC architecture) |
| **Database** | MongoDB (Atlas) via Mongoose 8 |
| **Media storage** | Cloudinary (streamed uploads via Multer memory storage) |
| **Rate limiting** | `express-rate-limit` (general + stricter AI/shopping tiers) |
| **Caching** | `node-cache` (in-memory TTL cache for shopping & trend tips) |
| **Auth** | Local (email/password) + Google OAuth (`google-auth-library`) |
| **Outfit pairing logic** | Groq (multi-model fallback chain via Groq API) |
| **Outfit image generation** | Cloudflare Workers AI (`flux-1-schnell`) |
| **Stylist chatbot & garment tagging** | Google Gemini (`@google/genai`) |
| **Virtual try-on** | IDM-VTON via Hugging Face (`@gradio/client`) + `sharp` PNG normalization |
| **Shopping data** | SerpApi (Google Shopping + Google Product APIs) |
| **Frontend** | React 19 (`client/src/`) built with Vite 8 multi-entry bundling into `Avant/js/react/` |
| **Styling & Charts** | Custom CSS (`Avant/css/style.css`), Cormorant Garamond & Montserrat fonts, Chart.js (Shop page) |
| **Hosting** | Render |

---

## ✦ Architecture Highlights

- **Clean MVC Separation** — Replaced a single monolithic server file with a minimal `server.js` entry point and dedicated folders:
  - `routes/` define HTTP paths and attach middleware/rate limiters.
  - `controllers/` handle request validation, caching, and HTTP responses.
  - `services/` isolate every third-party integration (Groq, Gemini, Cloudflare AI, Hugging Face Gradio, SerpApi, Cloudinary).
  - `models/` hold Mongoose schemas (`User`, `Trend`, `WardrobeItem`).
  - `middleware/` centralizes `x-username` auth guards, Multer upload filtering, and rate limiting.
  - `config/` manages database initialization (`db.js`).
  - `utils/` provides the shared in-memory TTL cache (`cache.js`).
- **Tiered Rate Limiting (`express-rate-limit`)** — Protects free-tier API quotas and prevents abuse without affecting static page loads:
  - **General API limiter:** 100 requests / 15 minutes per IP on all `/api/*` routes.
  - **Strict AI & shopping limiter:** 10 requests / minute per IP on `/api/generate-outfit-logic`, `/api/proxy-image`, `/api/trend-style-tips`, `/api/shop-compare`, `/api/virtual-tryon`, and `/api/chat-ai`.
  - `app.set('trust proxy', 1)` ensures accurate per-client IP detection behind reverse proxies like Render.
- **In-Memory TTL Caching (`node-cache`)** — Cuts redundant external API calls and speeds up repeat lookups:
  - **Shop compare (`/api/shop-compare`):** cached for 10 minutes per normalized search query (`shop:<query>`).
  - **Trend style tips (`/api/trend-style-tips`):** cached for 10 minutes per normalized style name (`trend-tips:<style>`).
- **Resilient AI Fallback Strategy** — Keeps user flows working even when free-tier AI models rate-limit or retire:
  - **Groq (outfit pairing & trend tips):** tries `openai/gpt-oss-120b` → `openai/gpt-oss-20b` → `qwen/qwen3.6-27b`; outfit generation falls back to a deterministic neutral pairing sheet if all models or keys fail.
  - **Gemini (stylist chatbot):** cycles through `gemini-flash-latest` → `gemini-3.6-flash` → `gemini-3.5-flash-lite`; garment description for try-on falls back to `"a clothing item"`.
  - **Cloudflare Workers AI (`flux-1-schnell`):** trims prompts safely at word boundaries (900 chars) and retries up to 3 times on error or timeout.
  - **SerpApi (shop compare):** runs a broadened second-pass search automatically for any e-commerce platforms missed in the first query.
- **Multi-Entry React Frontend** — `vite.config.js` builds each feature page in `client/src/` as a standalone ES module under `Avant/js/react/`, letting Express continue serving clean multi-page `.html` routes with zero SPA rewrite hacks.

---

## ✦ Project Structure

```text
avant-fashion/
├── server.js                        # Tiny Express entry point (env, DB, middleware, routes, start)
├── package.json                     # Scripts (start, dev, build, build:react) & dependencies
├── vite.config.js                   # Multi-entry Vite build config (client/src → Avant/js/react)
├── config/
│   └── db.js                        # MongoDB connection helper
├── models/
│   ├── User.js                      # Mongoose schema (local + Google auth)
│   ├── Trend.js                     # Mongoose schema (saved custom trends)
│   └── WardrobeItem.js              # Mongoose schema (saved wardrobe looks)
├── middleware/
│   ├── auth.middleware.js           # x-username lookup (attachUser & requireAuth guards)
│   ├── rateLimiter.js               # express-rate-limit (general + AI/shop strict limiters)
│   └── upload.middleware.js         # Multer memory storage (images only, 10MB max)
├── utils/
│   └── cache.js                     # node-cache wrapper with 10-minute default TTL
├── services/
│   ├── cloudinary.service.js        # Stream uploads & deletions on Cloudinary
│   ├── groq.service.js              # Groq LLM (trend tips, outfit pairing, fallback sheet)
│   ├── cloudflare.service.js        # Cloudflare Workers AI image generation + retries
│   ├── gemini.service.js            # Gemini AI stylist chatbot & garment description
│   ├── tryon.service.js             # Sharp PNG conversion + IDM-VTON Gradio virtual try-on
│   └── serpapi.service.js           # SerpApi Google Shopping & Product comparison
├── controllers/
│   ├── auth.controller.js           # Signup, login, Google Client ID, Google OAuth
│   ├── outfit.controller.js         # Outfit Lab logic & image proxy handlers
│   ├── wardrobe.controller.js       # Upload, list, and delete wardrobe items
│   ├── shop.controller.js           # Shop comparison handler (with TTL caching)
│   ├── tryon.controller.js          # Virtual try-on handler
│   ├── trend.controller.js          # Custom trends CRUD & style tips (with TTL caching)
│   └── chatbot.controller.js        # AI stylist chatbot handler
├── routes/
│   ├── auth.routes.js               # /api/signup, /api/login, /api/config/google-client-id, /api/auth/google
│   ├── outfit.routes.js             # /api/generate-outfit-logic, /api/proxy-image
│   ├── wardrobe.routes.js           # /api/upload-wardrobe, /api/my-wardrobe, /api/my-wardrobe/:id
│   ├── shop.routes.js               # /api/shop-compare
│   ├── tryon.routes.js              # /api/virtual-tryon
│   ├── trend.routes.js              # /api/upload-trend, /api/my-trends, /api/my-trends/:id, /api/trend-style-tips
│   └── chatbot.routes.js            # /api/chat-ai
├── client/                          # React 19 source code
│   └── src/
│       ├── common/                  # Shared Layout, Navbar, Footer, quotes, toast helpers
│       ├── home/                    # HomePage.jsx + entry
│       ├── login/                   # LoginPage.jsx + entry
│       ├── trends/                  # TrendsPage.jsx + entry
│       ├── outfit/                  # OutfitPage.jsx + entry
│       ├── wardrobe/                # WardrobePage.jsx + entry
│       ├── shop/                    # ShopPage.jsx + entry
│       ├── tryon/                   # TryonPage.jsx + entry
│       └── chatbot/                 # ChatWidget.jsx, chatStyles.js + entry
├── Avant/                           # Static frontend root served by Express
│   ├── index.html                   # Home
│   ├── trends.html                  # Trend Discovery
│   ├── outfit.html                  # The Outfit Lab
│   ├── wardrobe.html                # Digital Wardrobe
│   ├── shop.html                    # Shop the Look
│   ├── tryon.html                   # Virtual Fitting Room
│   ├── login.html                   # Auth
│   ├── navbar.html / footer.html    # Legacy layout partials
│   ├── css/
│   │   └── style.css                # Master stylesheet
│   ├── js/
│   │   ├── react/                   # Compiled React ES modules (generated by `npm run build`)
│   │   └── *.js                     # Legacy vanilla JS scripts (kept untouched)
│   └── assets/                      # Images, logos, banners, trend photography
└── .env                             # Environment variables (not committed)
```

---

## ✦ Getting Started

### Prerequisites
- Node.js 18+
- A MongoDB Atlas cluster (or local MongoDB instance)
- API keys for: Cloudinary, Google OAuth, Groq, Gemini, Cloudflare Workers AI, SerpApi, Hugging Face

### Installation

```bash
git clone <repo-url>
cd avant-fashion
npm install
```

### Environment Variables

Create a `.env` file in the project root:

```env
# Database (falls back to mongodb://127.0.0.1:27017/AvantDB if omitted)
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/AvantDB

# Cloudinary (media storage)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Google Sign-In
GOOGLE_CLIENT_ID=

# Groq (outfit pairing logic + trend tips)
GROQ_API_KEY_OUTFIT=
GROQ_API_KEY_TRENDS=

# Cloudflare Workers AI (outfit image generation)
CF_TOKEN=
CF_ACCOUNT_ID=

# Gemini (stylist chatbot + garment description)
GEMINI_API_KEY=

# Hugging Face (virtual try-on)
HF_TOKEN=

# SerpApi (shop price/rating comparison)
SERPAPI_KEY=

# Server port (optional, defaults to 3000)
PORT=3000
```

### Build Frontend (React)

Whenever you edit files under `client/src/`, rebuild the browser bundles into `Avant/js/react/`:

```bash
npm run build
```

### Run Locally

```bash
npm start
# or
node server.js
```

Visit **http://localhost:3000**

### Deploying (e.g. on Render)

1. Push your branch to GitHub (`.env` is gitignored and will **not** be committed).
2. Set the build command to `npm install && npm run build` and the start command to `npm start` (or `node server.js`).
3. Add every variable from `.env` under **Environment Variables** in your hosting dashboard.
4. Ensure your MongoDB Atlas cluster's **Network Access** allows connections from your host (`0.0.0.0/0` for dynamic cloud IPs).
5. Add your deployed URL to Google Cloud Console under **Authorized JavaScript origins** and **Authorized redirect URIs** for Google Sign-In to work in production.

---

## ✦ Notes on Third-Party AI Services

- **Outfit pairing (Groq):** free tier, with automatic model fallback and a deterministic neutral outfit fallback if all models fail.
- **Outfit images (Cloudflare Workers AI):** retries up to 3 times automatically on failure or timeout.
- **Virtual try-on (Hugging Face):** runs on a shared free GPU pool (`yisol/IDM-VTON`) with daily quota limits — occasional slow responses or queue timeouts (capped at 90s) are expected on the free tier.
- **Stylist chatbot (Gemini):** cycles through multiple Gemini Flash model names since Google periodically renames/retires models.
- **Shopping data (SerpApi):** cached for 10 minutes per query in memory to conserve monthly search credits.

---

<div align="center">

**AVANT** — *We don't create outfits, we curate alignments.*

</div>
