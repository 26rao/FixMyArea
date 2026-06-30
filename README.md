<div align="center">
  <img width="1200" height="475" alt="FixMyArea Banner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# 🛠️ FixMyArea — AI-Powered Civic Issue Reporting Platform

> A multi-agent, AI-driven civic platform that lets citizens report local infrastructure issues, tracks them through a 6-agent Gemini AI pipeline, and gives municipal officials a full command centre with RBAC access control.

**Live on AI Studio:** https://ai.studio/apps/5c3a08c9-573f-4f22-a0ea-141aebd57b71

[![Run on Google Cloud](https://deploy.cloud.google.com/button.svg)](https://deploy.cloud.google.com/?git_repo=https://github.com/26rao/FixMyArea.git)

---

## ✨ Features

| Feature | Description |
|---|---|
| 🗺️ **Google Maps Integration** | Interactive map to pin civic issues with reverse geocoding |
| 🔥 **Firebase Firestore** | Real-time database for issues, users, leaderboard, and comments |
| 🔐 **Firebase Auth + RBAC** | Email/password + Google Sign-In with role-based access (citizen / municipal) |
| 🤖 **Gemini AI (6-Agent Pipeline)** | Reporter → Verifier → Prioritizer → Predictor → Coordinator → Resolver |
| 🏛️ **Municipal Command Centre** | City officials can manage, filter, bulk-resolve, and export issues |
| 🧩 **Smart RBAC Engine** | Centralized `rbac.ts` resolver with email-heuristic + explicit role selection |
| 🔄 **Live Demo Role Switcher** | Instantly toggle Citizen ↔ Municipal in the header (no re-login required) |
| 🏆 **Leaderboard & Challenges** | Gamified civic engagement with points and badges |
| 📄 **PDF Export** | Single-issue dossiers and bulk municipal batch reports |
| 🌿 **Environmental Impact Tracking** | Measures CO₂ saved, water preserved, waste reduced per issue |

---

## 🏗️ Architecture

```
fixmyarea/
├── server.ts                    # Express backend — API routes, Gemini AI, Firebase Admin
├── src/
│   ├── App.tsx                  # Main React app — auth, RBAC tab routing, Firestore listener
│   ├── types.ts                 # Shared TypeScript interfaces (Issue, Volunteer, Challenge…)
│   ├── gemini-orchestrator.ts   # 6-agent Gemini AI pipeline
│   ├── index.css                # Global styles (Tailwind v4 + custom design tokens)
│   ├── main.tsx                 # React entry point
│   ├── lib/
│   │   ├── firebase.ts          # Firebase client SDK init (Firestore + Auth)
│   │   ├── localAuth.ts         # Offline-safe localStorage auth fallback (SHA-256 hashed)
│   │   ├── rbac.ts              # ★ Centralized Role & Access Manager (pure resolver function)
│   │   └── complaintPdf.ts      # PDF generation — single-issue + batch export
│   └── components/
│       ├── MapComponent.tsx         # Google Maps / SVG vector map fallback
│       ├── AuthModal.tsx            # Sign up / Sign in modal with role selector
│       ├── ComplaintFormModal.tsx   # Issue submission form with map pin + photo
│       ├── IssueDetailsModal.tsx    # Full issue detail + AI logs + comments
│       ├── AgentStatusView.tsx      # Live AI agent pipeline status panel
│       ├── LeaderboardView.tsx      # Civic engagement leaderboard
│       └── AnimatedCounter.tsx      # Animated stat counters
├── firebase-applet-config.json  # Firebase project config (auto-injected by AI Studio)
├── firestore.rules              # Firestore security rules
├── vite.config.ts               # Vite + TailwindCSS v4 config (with db.json watcher fix)
└── db.json                      # Fallback JSON DB (used when Firestore is unavailable)
```

---

## 🔐 Role-Based Access Control (RBAC)

FixMyArea has a fully centralized RBAC system managed in `src/lib/rbac.ts`.

### Available Roles

| Role | Access |
|---|---|
| `citizen` | Citizen Desk — report issues, view map, leaderboard, challenges |
| `municipal` | Municipal Core — manage all issues, bulk dispatch, PDF export, AI diagnostics |

### How Role Resolution Works

Role is resolved via `resolveRoleFromSignUp(fullName, email, accountType)` using this priority order:

1. **Explicit account type selection** — user picks "Citizen" or "Municipal Official" during sign-up
2. **Email keyword heuristics** — emails containing `admin`, `gov`, `municipal`, `department`, `council`, `city`, `officer` etc. → automatically assigned `municipal`
3. **Default** → `citizen`

### Role Switching

- **Persistent login**: Role stored in Firestore `users` collection, restored on every login
- **Live Demo Switcher**: The **Role: Citizen / Municipal** button in the top-right header instantly swaps roles without re-login (for demos and testing)
- **Local fallback**: Offline accounts (stored in localStorage) also respect the resolved role

### Server-side Validation

A dedicated `/api/auth/resolve-role` endpoint mirrors the client-side rules for server-side role verification.

---

## 🔑 Google Services — Connection Status

### 1. 🔥 Firebase Firestore
- **Config:** `src/lib/firebase.ts` (client) and `server.ts` (backend)
- **Project ID:** `glassy-hue-482309-f8`
- **Database ID:** `ai-studio-fixmyarea-5c3a08c9-573f-4f22-a0ea-141aebd57b71`
- **Usage:** Real-time `onSnapshot` listener in `App.tsx` syncs issues instantly. Server uses Firebase SDK for all mutations.
- **Fallback:** If Firestore is unreachable, the app polls `db.json` via REST every 3 seconds.
- **Rules:** `firestore.rules` — open for development, restrict before production.

### 2. 🔐 Firebase Authentication
- **Config:** `src/lib/firebase.ts`
- **Providers:** Email/Password + Google Sign-In (`GoogleAuthProvider`)
- **Auth domain:** `glassy-hue-482309-f8.firebaseapp.com`
- **Local fallback:** `src/lib/localAuth.ts` — SHA-256 hashed passwords in `localStorage`
- **Role system:** `citizen` or `municipal` roles stored in Firestore `users` collection, resolved by `rbac.ts`

### 3. 🗺️ Google Maps Platform
- **Config:** `src/components/MapComponent.tsx`, `vite.config.ts`
- **API Key env var:** `GOOGLE_MAPS_PLATFORM_KEY`
- **Library:** `@vis.gl/react-google-maps`
- **Fallback:** Auto-switches to built-in SVG vector engine if no API key
- **Features:** `APIProvider`, `Map`, `AdvancedMarker`, `Pin`

### 4. 🤖 Gemini AI
- **Config:** `src/gemini-orchestrator.ts`, `server.ts`
- **API Key env var:** `GEMINI_API_KEY`
- **Library:** `@google/genai`
- **Model:** `gemini-2.5-flash`
- **Pipeline:** 6 sequential AI agents — see AI Agent Pipeline below
- **Fallback:** Rich mock output keeps the app fully functional without an API key

---

## 🚀 Run Locally

### Prerequisites
- **Node.js** v18+

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your keys:

```bash
cp .env.example .env.local
```

```env
# Required — Gemini AI API key
GEMINI_API_KEY=your_gemini_api_key_here

# Optional — Google Maps Platform API key (SVG fallback if omitted)
GOOGLE_MAPS_PLATFORM_KEY=your_google_maps_api_key_here

# Optional — used for self-referential links and OAuth callbacks
APP_URL=http://localhost:3000
```

**Where to get API keys:**
- **Gemini:** https://aistudio.google.com/app/apikey
- **Google Maps:** https://console.cloud.google.com/apis/credentials

### 3. Run the development server
```bash
npm run dev
```

App runs at **http://localhost:3000**

> **Note on Vite HMR:** The Express backend writes `db.json` every 3 seconds as a polling fallback. `vite.config.ts` explicitly ignores `db.json` in the file watcher to prevent automatic page reloads.

---

## 🧪 Available Routes

| Route | Description |
|---|---|
| `/` | Redirects to `/citizen-desk` |
| `/citizen-desk` | Public citizen view — map, issue list, report modal |
| `/municipal-core` | Municipal dashboard — requires `municipal` role |

---

## 📦 Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 6 |
| **Styling** | Tailwind CSS v4 |
| **Animations** | Motion (Framer Motion) |
| **Icons** | Lucide React |
| **Backend** | Express.js (TypeScript via `tsx`) |
| **Database** | Firebase Firestore + JSON fallback (`db.json`) |
| **Auth** | Firebase Auth + local SHA-256 fallback |
| **RBAC** | Centralized resolver in `src/lib/rbac.ts` |
| **AI** | Google Gemini via `@google/genai` |
| **Maps** | Google Maps via `@vis.gl/react-google-maps` |
| **PDF** | jsPDF (single-issue dossiers + batch municipal reports) |

---

## 🤖 AI Agent Pipeline

Each submitted issue passes through a 6-step Gemini AI pipeline automatically:

```
1. Reporter     → Cleans and categorizes the raw issue description
2. Verifier     → Checks for duplicates within a 200 m radius
3. Prioritizer  → Assigns urgency score (1–10) and severity rating
4. Predictor    → Forecasts community impact and weather-related risks
5. Coordinator  → Recommends volunteers and calculates environmental savings
6. Resolver     → Auto-generates a formal complaint letter to local authorities
```

---

## 🔒 Security Notes

> ⚠️ **Before deploying to production:**
> - Update `firestore.rules` to restrict access by authentication.
> - Move Firebase config values to environment variables.
> - Never commit `.env.local` or API keys to version control.
> - Consider adding server-side JWT validation for the `/api/auth/resolve-role` endpoint.

---

## 📊 Firestore Collections

| Collection | Description |
|---|---|
| `issues` | All civic issues — status, coordinates, AI agent logs, comments, environmental impact |
| `users` | User profiles — name, email, `role` (`citizen`/`municipal`), points, badges |
| `leaderboard` | Aggregated resolved counts and civic points |
| `challenges` | Gamified civic challenges with progress tracking |

---

## 🛠️ Build & Deploy

```bash
# Build for production
npm run build

# Start production server
npm start
```

---

<div align="center">
  Built with ❤️ using Google AI Studio · Firebase · Gemini · Google Maps
</div>
