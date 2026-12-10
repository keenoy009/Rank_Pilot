# Rank Pilot — AI SEO Analyzer & Rank Tracker

Rank Pilot is a full-stack web app that audits any website's SEO with AI and tracks where your pages rank on Google for the keywords you care about.

**Live demo:** [rank-pilot-l2tn.onrender.com](https://rank-pilot-l2tn.onrender.com)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express_5-339933?logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)

---

## Features

- **AI SEO audit:** enter a URL and get an overall score, category scores (SEO, performance, accessibility, best practices), and a prioritized list of critical, warning, and info issues, each with a fix.
- **Real page scraping:** pages are loaded in a real headless browser through Browserbase, so JavaScript-rendered sites are analyzed correctly (meta tags, headings, links, images, alt text, load time, page size, and word count).
- **Keyword analysis:** shows the top keywords on the page with counts and density.
- **Google rank tracker:** track any keyword and domain pair. It scans the first 5 pages of Google results, records your position, and lists the top competitors.
- **Rank history:** a daily background job re-checks every active keyword and charts how its position changes over time. You can also refresh a keyword by hand or pause tracking.
- **Dashboard and history:** browse recent scans, see your average score, and search, filter, and delete past reports.
- **Accounts:** JWT login and sign-up with bcrypt-hashed passwords. The free plan allows 5 scans per day.
- **Light and dark theme:** the design is fully responsive.

## Tech Stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7, Axios, Lucide icons |
| Backend  | Node.js, Express 5, Mongoose, JWT, bcrypt, node-cron |
| AI       | Google Gemini API (`@google/genai`), using structured JSON output |
| Scraping | Browserbase and Playwright (remote headless Chrome) |
| Database | MongoDB Atlas |
| Hosting  | Render (a single web service: Express serves the API and the built React app) |

## Project Structure

```
Rank_Pilot/
├── client/                     # React + Vite frontend
│   ├── public/
│   └── src/
│       ├── assets/             # Static content for the landing page
│       ├── components/         # Shared UI (Navbar, cards, gauges, landing sections)
│       ├── context/            # AppContext (auth + API client), ThemeContext
│       └── pages/              # Home, Login, Dashboard, Analyze, Report, History, RankTracker, RankDetail
├── server/                     # Express API
│   ├── config/                 # MongoDB connection
│   ├── controllers/            # Route handlers (auth, analysis, rank)
│   ├── cron/                   # Daily rank-tracking job
│   ├── middleware/             # JWT auth guard
│   ├── models/                 # Mongoose schemas (User, Analysis, KeywordTracking)
│   ├── routes/                 # /api/auth, /api/analysis, /api/rank
│   ├── services/               # Scraper, Gemini, Google rank tracker
│   └── server.js               # App entry; also serves client/dist in production
├── package.json                # Root scripts for build, start, and dev
├── render.yaml                 # Render Blueprint for one-click deployment
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 20 or newer
- A [MongoDB Atlas](https://www.mongodb.com/atlas) database (the free M0 tier works)
- A [Google AI Studio](https://aistudio.google.com/apikey) API key
- A [Browserbase](https://www.browserbase.com) API key

### 1. Clone and install

```bash
git clone https://github.com/keenoy009/Rank_Pilot.git
cd Rank_Pilot
npm run install-all
```

### 2. Configure environment variables

Copy the example files and fill them in:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

| Variable | Where | Description |
|----------|-------|-------------|
| `MONGODB_URI` | server | MongoDB connection string |
| `JWT_SECRET` | server | A long random string for signing tokens |
| `GEMINI_API_KEY` | server | Google AI Studio key |
| `BROWSERBASE_API_KEY` | server | Browserbase key |
| `GEMINI_MODEL` | server (optional) | Model name. Defaults to `gemma-4-31b-it` |
| `FREE_DAILY_LIMIT` | server (optional) | Scans per day on the free plan. Defaults to 5 |
| `CLIENT_URL` | server (optional) | Allowed CORS origins, separated by commas |
| `VITE_BACKEND_URL` | client | API URL used in development, e.g. `http://localhost:5000` |

### 3. Run in development

Open two terminals:

```bash
npm run dev:server   # API on http://localhost:5000
npm run dev:client   # App on http://localhost:5173
```

### 4. Production build

```bash
npm run build   # installs dependencies and builds client/dist
npm start       # Express serves the API and the built app on $PORT
```

## Deploying to Render

1. Push this repository to GitHub.
2. On [Render](https://render.com), choose **New → Blueprint** and select this repository. Render reads `render.yaml`.
3. Enter `MONGODB_URI`, `GEMINI_API_KEY`, and `BROWSERBASE_API_KEY` when Render asks for them. It generates `JWT_SECRET` automatically.
4. In MongoDB Atlas, go to **Network Access** and allow `0.0.0.0/0` so Render can reach the database.

> Render's free instances go to sleep when idle, so the first request can take about 30 seconds and the daily cron job only runs while the service is awake.

## API Reference

All routes except register and login need the header `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Log in and receive a JWT |
| GET | `/api/auth/user` | Get the current user |
| POST | `/api/analysis/analyze` | Start an SEO analysis `{ url }` |
| GET | `/api/analysis/list?page=&limit=` | List your analyses, paginated |
| GET | `/api/analysis/:id` | Get a full analysis report |
| DELETE | `/api/analysis/:id` | Delete an analysis |
| POST | `/api/rank/add` | Track a keyword `{ keyword, url }` |
| GET | `/api/rank/list` | List tracked keywords |
| GET | `/api/rank/:id` | Get a keyword with its rank history and competitors |
| POST | `/api/rank/:id/refresh` | Re-check a ranking now |
| PUT | `/api/rank/:id/toggle` | Pause or resume daily tracking |
| DELETE | `/api/rank/:id` | Stop tracking a keyword |
| GET | `/api/health` | Health check |

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

This project is released under the [MIT License](LICENSE.md).
