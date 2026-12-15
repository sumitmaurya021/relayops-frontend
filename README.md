# RelayOps — Frontend Dashboard

**RelayOps** is a webhook & event-pipeline reliability platform. This repository contains the React.js dashboard for managing workspaces, ingest endpoints, event logs, Dead-Letter Queue (DLQ) replays, and alerting.

## Tech Stack
- **Framework:** React.js + Vite
- **Language:** TypeScript
- **Styling:** Tailwind CSS (planned)
- **State & Data Fetching:** TanStack Query (planned)

## Local Setup
1. Copy `.env.example` to `.env`:
   ```powershell
   cp .env.example .env
   ```
2. Install dependencies:
   ```powershell
   npm install
   ```
3. Start the development server:
   ```powershell
   npm run dev
   ```
4. Build for production:
   ```powershell
   npm run build
   ```
