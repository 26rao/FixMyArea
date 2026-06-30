# FixMyArea — Multi-Agent Civic Issue Orchestrator

**FixMyArea** is a state-of-the-art civic reporting, monitoring, and remediation platform. It bridges the gap between community members (citizens) and municipal officials, using a **Multi-Agent AI Pipeline** powered by Gemini to automatically sanitize, verify, prioritize, and coordinate civic repairs.

---

## 🏛️ System Architecture Overview

The application is built on a modern full-stack TypeScript architecture:

```mermaid
graph TD
    Citizen[Citizen User] -->|Reports Issue| ReactApp[React Frontend App.tsx]
    Muni[Municipal Official] -->|Manages Command Centre| ReactApp
    ReactApp -->|REST API Calls| ExpressServer[Express Server server.ts]
    ExpressServer -->|Sync / Cache| LocalDB[(Local DB db.json)]
    ExpressServer -->|Sync / Fallback| Firestore[(Firebase Firestore)]
    ExpressServer -->|Triggers Pipeline| GeminiOrch[Gemini Multi-Agent Orchestrator]
    GeminiOrch -->|Structured JSON Output| ExpressServer
```

---

## ⚙️ Core Technical Features

### 1. Multi-Agent AI Orchestration (`gemini-orchestrator.ts`)
When a new complaint is filed, the backend triggers an asynchronous multi-agent pipeline powered by a structured single-call Gemini formulation. The pipeline simulates an assembly line of specialized agents:
- **Reporter Agent**: Sanitizes descriptions, polishes spelling/grammar, and standardizes categories.
- **Verifier Agent**: Checks for database duplication, computes a verification confidence score, and flags duplicate issues.
- **Prioritizer Agent**: Evaluates safety risks, computes a priority/urgency coefficient (1-10 scale), and lists hazard assessments.
- **Predictor Agent**: Simulates 7-day outlook risks, potential structural failures, and integrates localized weather warnings.
- **Coordinator Agent**: Matches appropriate volunteer skills and computes carbon offset offsets (CO2, clean water saved, landfill waste diverted).
- **Resolver Agent**: Compiles a formal legal municipal petition letter containing GPS coordinates, AI risk logs, and coordinate boundaries.

### 2. Dual-Role Unified Dashboard (`src/App.tsx`)
The interface supports Role-Based Access Control (RBAC) resolved dynamically using email/account parameters (`src/lib/rbac.ts`):
- **Citizen Desk (`role = "citizen"`)**:
  - **Submit Reports**: Modal interface supporting map-pin drops, voice transcription (Web Speech Recognition API), photo template pre-fills, and custom file uploads.
  - **My Reports Dashboard**: Segmented filter allowing citizens to view only their submitted tickets, monitor live status updates, and download their personal report list as a branded PDF.
  - **Leaderboard & Challenges**: Gamified panels displaying active community members, XP points, and unlocked badges (e.g., "First Responder", "Hydrologist").
- **Municipal Command Centre (`role = "municipal"`)**:
  - **Command Queue**: A high-performance control queue sorting tickets by category, priority coefficient, and zone.
  - **Operations Board**: Allows batch status updates, duplicate auditing, AI pipeline reanalysis, and generating consolidated administrative PDF digests.

### 3. Spatial Analytics & Geofencing (`components/MapComponent.tsx`)
- Displays an interactive map of San Francisco using Leaflet.
- Renders custom category markers and geofences administrative zones dynamically:
  - **West Zone**: Golden Gate Park / Sunset (Lng < -122.46)
  - **North Zone**: Downtown / Marina (Lat > 37.775)
  - **South Zone**: Bernal Heights / Mission (Lat < 37.755)
  - **Central / Mission Zone**: Castro / Mission (Default)
- Intercepts clicks to extract coordinate parameters for reporting.

### 4. Interactive Civility Discussions (`components/IssueDetailsModal.tsx`)
- Contains a constructive local council chat feed moderated in real-time by a **GuardAgent** simulation (filtering spam or unconstructive terms like "fake").
- Citizens and municipal staff can post comments and attach progress photos (converted to Base64) to show remediation status.

### 5. Technical Quality Polish
- **Browser Notifications**: Sends status change updates to citizens via the HTML5 Notification API.
- **Form Duplication Detection**: Performs real-time distance calculations (Haversine formula within 200m) and title keyword matching to warn users of duplicates before submission.
- **Dark Mode**: Premium theme toggle supported via persistent custom CSS variables in `index.css`.
- **Submission Rate-Limiting**: Enforces a server-side 30-second throttle limit per user/IP combination to prevent spam.
- **Mobile Responsive Segmented Layout**: Segmented viewport switcher layout rendering separate view panels on screens under 1024px, preventing stacking list scrolls.
