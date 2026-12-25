# Website Builder OS

> **Design search studio, client finder, AI website builder, and one-click publisher.**

**Website Builder OS** turns a rough idea into a researched, custom-designed, multi-version static website — and helps you find local businesses, pitch them with tailored outreach, and publish live previews directly to **Cloudflare Pages** or **Netlify**.

Built with **React 19**, **Vite 8**, **Tailwind CSS v4**, **Express**, and **TypeScript**, with pluggable AI routing across **Gemini**, any **OpenAI-compatible LLM**, and **Hermes-Agent**.

---

## Table of Contents

- [Features](#features)
- [Workflow Overview](#workflow-overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Connections & Integrations](#connections--integrations)
  - [AI Engines (Gemini, Custom LLM, Hermes-Agent)](#ai-engines)
  - [Image Generation (Google Flow `gflow-cli` & Higgsfield)](#image-generation)
  - [Search & Discovery (SerpAPI & Mobbin)](#search--discovery)
  - [Publishing (Cloudflare Pages & Netlify)](#publishing)
- [API Reference](#api-reference)
- [Scripts](#scripts)
- [Storage & Security Notes](#storage--security-notes)
- [Troubleshooting](#troubleshooting)
- [License](#license)

---

## Features

### Design Search & Website Studio
- **6-step guided run**: *Idea → Search → Picks → Questions → Brief → Build* (with built-in versioned *Sites* management).
- **On-topic reference scouting**: Extracts topic and style keywords, runs deduplicated UI-design queries via SerpAPI when configured, filters out noisy/off-topic domains, enforces per-host diversity, and interleaves results across sources.
- **Orbit selection stage**: Visual orbit canvas for browsing references, uploading custom finds, and **drag-to-rank priority** (`#1 LEAD`, `#2`, …) in the selection tray.
- **Adaptive discovery & briefs**: Generates clarifying question rounds and a structured creative brief informed by your ranked references.
- **Multi-version static site generation**: Produces self-contained HTML/CSS/JS websites served from `/concepts/<lead>/v<n>/` with live preview links and downloadable ZIP archives.
- **Checkpoint & restart recovery**: Saves `DIRECTION.md` and `index.html` as each step finishes, automatically resumes the most recent interrupted build after a server restart, and provides a one-click **Resume** button on stopped or failed builds.

### Live Previews, Comparison & Brand Kit
- **True-to-life thumbnails**: `LiveSiteFrame` scales the real `1280px` desktop render via `ResizeObserver` instead of static placeholder mockups.
- **Responsive Watch & Compare modal**: Switch between **Desktop**, **Tablet**, and **Mobile** viewports, compare **Before / After** versions side by side, and submit inline quick-edit revisions.
- **AI Design Review**: Run automated quality reviews and generate actionable revision suggestions on any build.
- **Extracted Brand Kit**: Automatically pulls color palettes, typography pairings, and visual direction into the **Story View** for each generated site.

### Client Finder & Outreach CRM
- **Google Maps business discovery**: Search real local businesses by business type, country, and city using SerpAPI.
- **One-click design & reuse**: Spin up a dedicated website build for any lead—or reuse an existing template build.
- **Pipeline tracking**: Move prospects across **New**, **Designed**, **Sent**, and **Won** stages.
- **Saved outreach emails**: Generate tailored pitch emails (with pricing, currency, cadence, notes, and live preview link), automatically save drafts on the client record, copy them, or open directly in `mailto:`.

### Publishing & Workspace Utilities
- **Cloudflare Pages Direct Upload** (`*.pages.dev`) and **Netlify** publishing with one-click default switching, republishing, and unlinking from any site card.
- **Studio Chat**: Built-in contextual assistant aware of your current run and active tab.
- **Activity, Trash & Multi-language UI**: Soft-delete/restore for runs and websites, bulk actions, appearance/palette/layout settings, and i18n dictionary loading (`en`, `fr`, `es`, `de`, `pt`, `it`).

---

## Workflow Overview

```text
Idea ──► Search ──► Picks (Orbit + Rank) ──► Questions ──► Brief ──► Build (v1, v2, ...)
                                                                         │
                       ┌──────────────────┬──────────────────────────────┤
                       ▼                  ▼                              ▼
                Live Preview &     Story View & Brand Kit       Publish (Cloudflare Pages
                Before/After       + FLOW_PROMPTS.json          or Netlify) / Download ZIP
                Compare
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide Icons |
| **Typography** | Geist, Geist Mono, Instrument Serif |
| **Backend** | Express 4 running on Node.js (`tsx server.ts`) with `vite.middlewares` in dev |
| **AI SDK & Routing** | `@google/genai` (Gemini) + built-in OpenAI-compatible `/v1/chat/completions` client (Custom LLM & Hermes-Agent) |
| **Image Workflow** | `gflow-cli` (`ffroliva/gflow-cli`) via safe `execFile` invocation + optional Higgsfield key |
| **Publishing** | Cloudflare Pages Direct Upload REST API & Netlify REST API |
| **Persistence** | Local JSON store (`data/`), generated site artifacts (`data/sites/`), and server-only credentials (`data/keys.json`) |

---

## Project Structure

```text
.
├── index.html                  # HTML entry point & Google Fonts
├── metadata.json               # App metadata & capabilities
├── package.json                # Scripts & dependencies
├── install.sh                  # Linux & macOS prerequisite checker & installer
├── install.ps1                 # Windows PowerShell installer
├── install.bat                 # Windows double-click installer launcher
├── tsconfig.json               # TypeScript configuration
├── vite.config.ts              # Vite + React + Tailwind v4 config
├── .env.example                # Environment variable template
├── server.ts                   # Express server, API routes & static /concepts hosting
├── server/
│   ├── ai.ts                   # Unified AI router (Gemini, Custom LLM, Hermes-Agent)
│   ├── brandKit.ts             # Brand palette & typography extraction
│   ├── cloudflare.ts           # Cloudflare Pages Direct Upload API client
│   ├── gflow.ts                # Google Flow (gflow-cli) detection & execFile runner
│   ├── places.ts               # Countries & towns lookup helper
│   ├── store.ts                # Persistent JSON state & server-side key store
│   ├── svgCards.ts             # Fallback SVG card generator with hex normalization
│   ├── workflows.ts            # Search, questions, briefs, builds, reviews & emails
│   └── zip.ts                  # Static site ZIP archive builder
├── src/
│   ├── App.tsx                 # Main app shell & navigation
│   ├── main.tsx                # React mount entry
│   ├── types.ts                # Shared frontend TypeScript types
│   ├── lib/api.ts              # Typed REST client & URL/formatting helpers
│   └── components/
│       ├── Header.tsx          # Top navigation bar
│       ├── StepIdea.tsx        # Step 1: Project prompt & inspiration upload
│       ├── StepSearch.tsx      # Step 2: Live reference scouting
│       ├── StepPicks.tsx       # Step 3: Reference selection
│       ├── OrbitStage.tsx      # Visual orbit browser + drag-to-rank tray
│       ├── StepQuestions.tsx   # Step 4: Clarifying discovery questions
│       ├── StepBrief.tsx       # Step 5: Creative brief editor
│       ├── StepBuild.tsx       # Step 6: Build launcher & progress
│       ├── StepSites.tsx       # Run-scoped generated site versions
│       ├── WebsitesTab.tsx     # Global websites gallery & saved designs
│       ├── SiteCard.tsx        # Live preview card, publish/unlink & actions
│       ├── LiveSiteFrame.tsx   # Responsive 1280px ResizeObserver preview frame
│       ├── StoryView.tsx       # Design story, Brand Kit & gflow prompts
│       ├── ClientsTab.tsx      # Google Maps Client Finder & CRM pipeline
│       ├── ConnectionsTab.tsx  # AI, image, search & publishing integrations
│       ├── ActivityTab.tsx     # Run activity & Trash management
│       ├── VenariChat.tsx      # Contextual chat drawer
│       ├── Modals.tsx          # Watch/Compare modal, Email composer & Settings
│       └── Icons.tsx           # Brand & UI icon helpers
├── public/                     # Static assets & favicon
└── data/                       # Runtime state, uploaded references & built sites
```

---

## Getting Started

### Prerequisites

- **Node.js 20+** (recommended) and **npm** (or **Bun**, as `bun.lock` is included)
- Optional:
  - A **Gemini API key** (if using the built-in Builder AI Engine) or an **OpenAI-compatible LLM / Hermes-Agent** endpoint
  - A **SerpAPI key** for real web reference search and Google Maps client discovery
  - A **Cloudflare** account + API token or **Netlify** personal access token for public publishing
  - Local **`gflow-cli`** installation for automated Google Flow image generation

### One-Command Installer (Linux, macOS & Windows)

Use the bundled installer to check and install prerequisites (**Node.js 20+**, **npm**, optional **git**, and optional **`gflow-cli`**), create `.env` from `.env.example`, ensure `data/keys.json` is listed in `.gitignore`, install dependencies, and build the app.

#### Linux & macOS
```bash
chmod +x install.sh
./install.sh
```

Useful flags:
```bash
./install.sh --check-only   # Verify prerequisites only (no changes)
./install.sh --with-gflow   # Also install uv + gflow-cli for Google Flow
./install.sh --no-build     # Skip production build step
./install.sh --start        # Start the dev server after installing
./install.sh --yes          # Auto-confirm prerequisite installs
```

#### Windows (PowerShell)
```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```
Or double-click **`install.bat`** from File Explorer / Command Prompt.

Useful flags:
```powershell
.\install.ps1 -CheckOnly    # Verify prerequisites only (no changes)
.\install.ps1 -WithGflow    # Also install uv + gflow-cli for Google Flow
.\install.ps1 -NoBuild      # Skip production build step
.\install.ps1 -Start        # Start the dev server after installing
.\install.ps1 -Yes          # Auto-confirm prerequisite installs
```

### Manual Installation

```bash
git clone <your-repo-url>
cd <your-repo-directory>
npm install
```

### Configuration

Copy `.env.example` to `.env` and fill in your environment variables:

```bash
cp .env.example .env
```

### Run in Development

Starts the Express API server with Vite middleware on **port `3000`**:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Production Build & Start

```bash
npm run build
npm start
```

> `npm start` executes `tsx server.ts`, serving the built frontend alongside all `/api/*` and `/concepts/*` routes on port `3000`.

### Docker Self-Hosting (VPS)

Build and run alongside Hermes-Agent or Ollama with persistent workspace data mounted to `/app/data`:

```bash
docker build -t website-builder-os .
docker run -d \
  --name website-builder-os \
  -p 3000:3000 \
  -v "$(pwd)/data:/app/data" \
  --env-file .env \
  website-builder-os
```

Docker automatically monitors `GET /api/health` every 30 seconds.

---

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional* | Server-side key for the built-in Gemini AI engine. Required only if Gemini is your active AI provider. |
| `APP_URL` | Optional | Public URL where Website Builder OS is hosted (used for self-referential preview links). |
| `DISABLE_HMR` | Optional | When set to `true`, disables Vite HMR and file watching (used in hosted studio containers). |

> All third-party integration credentials (SerpAPI, Custom LLM, Hermes-Agent, Cloudflare Pages, Netlify, Higgsfield, etc.) are configured inside the **Connections** tab and saved strictly server-side in `data/keys.json` — they are never sent back to the browser.

---

## Connections & Integrations

Open the **Connections** tab in the app to configure, test, and switch default providers.

### AI Engines

Website Builder OS routes all text and JSON AI tasks (scouting helpers, clarifying questions, briefs, builds, reviews, outreach emails, and chat) through whichever engine is marked **DEFAULT**, and automatically fails over to any other configured AI provider if the primary returns an error or quota limit:

| Provider | How to Configure |
| --- | --- |
| **Builder AI Engine (Gemini)** | Powered by server-side `GEMINI_API_KEY`. Click **Set default** to switch back anytime. |
| **Custom LLM** | Connect any OpenAI-compatible `/v1/chat/completions` endpoint. Includes one-click presets for **OpenRouter** (`https://openrouter.ai/api/v1`), **OpenAI** (`https://api.openai.com/v1`), **Groq** (`https://api.groq.com/openai/v1`), and **Ollama** (`http://127.0.0.1:11434/v1`). Supports live **Fetch models** discovery from `/v1/models`, optional Bearer API key (leave blank when updating to keep the saved key), **Save & test**, and **Set default**. |
| **Hermes-Agent** | Connects to [NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent) via its OpenAI-compatible HTTP gateway (`hermes gateway` with `API_SERVER_ENABLED=true`). Defaults to `http://127.0.0.1:8642/v1` and model `hermes-agent`, with live **Fetch models** discovery and optional `API_SERVER_KEY`. |

### Image Generation

| Provider | How to Configure |
| --- | --- |
| **Google Flow (`gflow-cli`)** *(Default)* | Integrates with [ffroliva/gflow-cli](https://github.com/ffroliva/gflow-cli) via safe `execFile` calls (no shell interpolation). Click **Check CLI** or set a custom binary path under **Path**. When `gflow` is not installed in the host environment (e.g. a minimal container), Website Builder OS saves `FLOW_PROMPTS.json` and runnable `gflow image t2i` CLI commands inside each build's Story View. |
| **Google Stitch** | Connects to the remote MCP endpoint (`https://stitch.googleapis.com/mcp`) using an API key from [stitch.withgoogle.com](https://stitch.withgoogle.com) (*Settings → API Keys*). Generates UI screens & HTML directly in the **Build** step (optionally by default), with automatic fallback to your active AI engine for polishing or errors. |
| **Higgsfield** | Optional API key connection. Can be switched to default once connected. |

### Search & Discovery

| Provider | How to Configure |
| --- | --- |
| **SerpAPI** | Paste your SerpAPI key in **Connections** to enable real Google Images UI-design scouting and real Google Maps local business discovery in **Clients**. |
| **Mobbin** | Toggle on/off to include Mobbin as a scouting source. |
| **21st.dev / Components** | Optional component library API key. |

### Publishing

| Provider | How to Configure |
| --- | --- |
| **Cloudflare Pages** | Uses the official **Direct Upload API** (`GET upload-token` → `POST pages/assets/upload` → `POST pages/assets/upsert-hashes` → `POST deployments` with plain-text `manifest` field). Provide your **Account ID**, optional **Project prefix**, and an API Token with **`Cloudflare Pages: Edit`** permission. Click **Save & verify** to validate credentials. Publishes live to `*.pages.dev`. |
| **Netlify Publishing** | Add a Netlify personal access token to deploy generated sites to live Netlify URLs. |

When both publishers are connected, use **Set default** on either card to choose your primary publish target. Site cards expose **Publish / Republish** and **Unlink preview**.

### Optional Remote Access
- **Tailnet URL**: Save a Tailscale URL (`https://your-machine.ts.net`) for local/remote preview references.

---

## API Reference

All routes are served under the same Express host (default `http://127.0.0.1:3000`).

### Settings & Bootstrap
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/bootstrap` | Initial app state (runs, websites, connections, settings) |
| `GET` / `POST` | `/api/model` | Read or update default Gemini model |
| `POST` | `/api/settings` | Update theme, palette, layout, or UI language |
| `GET` | `/api/health` | Health check (`ok`, `status`, `uptimeSeconds`, `activeAiProvider`, `version`) |
| `GET` | `/api/update` | Check version status |

### Connections
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/connections` | List all connections with status & `meta.isDefault` flags (no secrets returned) |
| `POST` | `/api/ai-provider/default` | Switch active AI provider (`gemini`, `llm`, `hermes`) |
| `POST` | `/api/llm/config` · `/api/llm/test` · `/api/llm/models` | Save/clear, test, or fetch live `/v1/models` from Custom LLM endpoint |
| `POST` | `/api/hermes/config` · `/api/hermes/test` · `/api/hermes/models` | Save/clear, test, or fetch live `/v1/models` from Hermes-Agent gateway |
| `POST` | `/api/google-flow/check` · `/api/google-flow/toggle` | Detect/validate `gflow-cli` binary or toggle enabled state |
| `POST` | `/api/stitch/config` · `/api/stitch/test` · `/api/stitch/default` | Verify & save Google Stitch MCP key/project/model, test connection, or toggle default |
| `POST` | `/api/image-provider/default` | Switch default image provider (`google-flow`, `higgsfield`) |
| `POST` | `/api/cloudflare/config` | Verify & save (or clear) Cloudflare Pages credentials |
| `POST` | `/api/netlify/key` | Save or clear Netlify access token |
| `POST` | `/api/publish-provider/default` | Switch default publisher (`cloudflare`, `netlify`) |
| `POST` | `/api/serpapi/key` | Save or clear SerpAPI key |
| `POST` | `/api/higgsfield/key` | Save or clear Higgsfield key |
| `POST` | `/api/components/key` | Save or clear components API key |
| `POST` | `/api/mobbin/toggle` | Enable or disable Mobbin scouting |
| `POST` | `/api/tailnet` | Save Tailnet base URL |

### Runs (Design Studio)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` / `POST` | `/api/runs` | List runs or create a new run (automatically starts search) |
| `GET` / `PATCH` / `DELETE` | `/api/runs/:id` | Read, update, or soft-delete a run |
| `POST` | `/api/runs/bulk-delete` | Soft-delete multiple runs |
| `POST` | `/api/runs/:id/search` | Trigger initial search or fetch more references |
| `POST` | `/api/runs/:id/stop` | Stop an active search/generation job |
| `POST` | `/api/runs/:id/finds/upload` | Upload a custom reference image to a run |
| `POST` | `/api/inspiration/upload` | Upload inspiration image for a new idea |
| `POST` | `/api/runs/:id/questions` | Generate a round of clarifying questions |
| `POST` | `/api/runs/:id/brief` | Generate the creative brief |
| `POST` | `/api/runs/:id/build` | Start a new website build version |

### Websites & Publishing
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/websites` | List all website builds and saved designs |
| `GET` | `/api/websites/:id/story` | Fetch build story, extracted Brand Kit & `FLOW_PROMPTS.json` |
| `GET` | `/api/websites/download` | Download a generated website as a `.zip` |
| `POST` | `/api/websites/:id/review` | Run AI design review & suggestions |
| `POST` | `/api/websites/:id/stop` | Stop an in-progress build |
| `POST` | `/api/websites/:id/resume` | Resume a stopped or failed build from its last saved checkpoint (`DIRECTION.md` / `index.html`) |
| `POST` | `/api/websites/:id/publish` | Publish to default or specified provider (`cloudflare` / `netlify`) |
| `POST` | `/api/websites/:id/unlink` | Clear live Cloudflare/Netlify URLs from a build |
| `POST` | `/api/websites/email` | Draft a client outreach email (optionally saving to a client) |
| `POST` | `/api/designs/save` | Toggle bookmark status for a design |
| `DELETE` | `/api/websites/:id` | Soft-delete a website build |
| `POST` | `/api/websites/bulk-delete` | Soft-delete multiple websites |
| `GET` | `/concepts/:lead/:ver/*` | Serve generated static website previews (accepts `v1` or `1`) |

### Clients, Places, Trash & Chat
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/places/countries` · `/api/places/towns` | Country & city autocomplete for Client Finder |
| `GET` | `/api/clients` | List discovered clients and active mission state |
| `POST` | `/api/clients/mission` | Start a Google Maps client discovery mission |
| `PATCH` | `/api/clients/:id` | Update pipeline stage, email status, or contact email |
| `POST` | `/api/clients/:id/design` | Start a new design run for a client or reuse an existing build |
| `GET` / `POST` / `DELETE` | `/api/trash` · `/api/trash/restore` · `/api/trash/:kind/:id` | View, restore, or permanently delete trashed runs/websites |
| `GET` / `POST` | `/api/venari` · `/api/venari/send` · `/api/venari/new` | Read, send messages to, or reset contextual chat |

---

## Scripts

| Command | Action |
| --- | --- |
| `npm run dev` | Start Express + Vite development server on port `3000` |
| `npm run build` | Build production frontend assets into `dist/` |
| `npm start` | Start production Express server (`tsx server.ts`) |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |
| `npm run preview` | Preview Vite production build only (without Express API routes) |
| `npm run clean` | Remove `dist/` and compiled `server.js` |

---

## Storage & Security Notes

- **Secrets stay on the server**: API keys and tokens entered in **Connections** are written to `data/keys.json` with restrictive file permissions (`0o600`). They are redacted in error messages (`sk-...` patterns masked) and never returned in API payloads.
- **Git & Docker protection**: `.gitignore` and `.dockerignore` exclude `data/keys.json`, runtime `data/` folders (`runs/`, `builds/`, `sites/`, `uploads/`, `clients/`, `cache/`, `trash/`), and `.env*` files so private credentials are never committed or baked into container images.
- **SerpAPI caching**: Image search and Google Maps client discovery results are cached locally in `data/cache/` for 24 hours to save API credits and make repeat searches instant.
- **URL & binary validation**: Custom LLM / Hermes-Agent base URLs are validated to require `http://` or `https://`, and `gflow-cli` paths are validated and executed via `execFile` rather than a shell.

---

## Troubleshooting

- **Search returns rate-limit errors on Gemini**: Add a **SerpAPI** key in **Connections** so design scouting and Client Finder run through SerpAPI, or switch your active AI engine to a **Custom LLM** / **Hermes-Agent**.
- **Google Flow (`gflow-cli`) shows not installed**: Install `gflow-cli` locally from [ffroliva/gflow-cli](https://github.com/ffroliva/gflow-cli), authenticate it, then click **Check CLI** (or update its executable path) in **Connections**. In hosted environments without `gflow`, copy the generated commands from the build's **Story View**.
- **Cloudflare Pages verification fails**: Confirm your token has **Account → Cloudflare Pages → Edit** permission and that the Account ID matches the 32-character ID in your Cloudflare dashboard.
- **Custom LLM / Hermes-Agent unreachable**: Verify the base URL includes `/v1` when required by the server (e.g., `http://127.0.0.1:8642/v1` for Hermes-Agent with `API_SERVER_ENABLED=true`, `http://127.0.0.1:11434/v1` for Ollama) and is reachable from the machine running `server.ts`.

---

## License

Add your preferred license (e.g., MIT) in a `LICENSE` file before publishing publicly.
