# Insight Dashboard - Project Governance & Resource Allocation

![Banner](https://img.shields.io/badge/Status-Active-emerald?style=for-the-badge)
![Tech](https://img.shields.io/badge/Built%20With-React%20%2B%20FastAPI-blue?style=for-the-badge)
![Aesthetics](https://img.shields.io/badge/Design-Premium%20Aesthetic-violet?style=for-the-badge)

A high-performance, real-time analytics dashboard designed for enterprise project management. It enables seamless resource allocation, team timesheet logging, and dynamic KPI monitoring with a focus on visual clarity and user experience.

---

## 🌟 Executive Summary

The **Insight Dashboard** serves as a "control tower" for project leads and team members. It transforms raw resource data into actionable insights through a dual-perspective interface:
- **User-Centric**: Focused on individual performance, timesheets, and personal project allocations.
- **Project-Centric**: Focused on overall delivery, budget burn, timeline health, and team composition.

---

## 🚀 Key Features

### 1. Dynamic Project Governance
- **Self-Healing Data**: Rename or delete users/projects globally; all references across the dashboard are updated instantly.
- **Timeline Velocity**: Automated tracking of project maturity based on Start/End dates.
- **Budget Monitoring**: Real-time tracking of "Planned vs. Burned" hours.

### 2. Member DNA & KPI Management
- **Custom Performance Metrics**: Add any numeric or qualitative metric (e.g., "Velocity", "Bug Count") on-the-fly.
- **Identity Cards**: Professional dossier-style cards for team members showing role, tech stack, and location.
- **Inline Editing**: A "Pro" editing experience—click any text to modify it instantly with real-time state sync.

### 3. Execution Balance Visualizations
- **Orange & Green Analytics**: Custom-themed Pie Charts (powered by Recharts) visualize project workload and KPI distribution.
- **Dynamic Legends**: Context-aware tooltips and legends for deep-dive analysis.
- **Progressive Animations**: Smooth, hardware-accelerated transitions that make the data feel "alive."

### 4. Enterprise Timesheet System
- **Range-Based Logging**: Calculate hours from "Start" to "End" times automatically.
- **Identity Persistence**: Restricted views and local authentication simulations for member privacy.

---

## 🛠️ Technical Architecture

### Frontend Ecosystem
- **Core**: React 18 + Vite (for sub-second HMR).
- **Type Safety**: strict TypeScript implementation across all data models (`DashboardData`, `ProjectMetrics`, `UserProfile`).
- **Styling**: Tailwind CSS with a custom-engineered **Dual-Mode Design System** (responsive dark/light support via HSL variables).
- **Components**: Optimized Shadcn UI & Radix UI primitives.
- **Charts**: Recharts (Customized with specialized HSL tokens for Orange/Green aesthetics).

### Data Flow
1. **Ingestion**: Client-side Excel/CSV parsing via `XLSX` with robust column mapping and data cleaning.
2. **State Management**: Centralized React state with `useCallback` optimizations to prevent redundant re-renders on high-density grids.
3. **Visualization**: Real-time transformation of project metrics into formatted chart data with automated "No Data" fallback states.

### Backend Infrastructure
- **API Engine**: **FastAPI (Python)** for high-performance, asynchronous data handling.
- **Persistence**: Hybrid approach utilizing local JSON state for rapid prototyping and future-ready SQLite relational integration.
- **Auto-Documentation**: Integrated Swagger UI for API endpoint discovery and testing.

---

## 📂 Project Structure

```bash
├── frontend/             # React Application
│   ├── src/
│   │   ├── components/   # UI & Dashboard Sub-components
│   │   ├── lib/          # Excel Parser & Core Data Logic
│   │   ├── pages/        # Main Dashboard Layouts
│   │   └── index.css     # Global Design System (HSL Tokens)
├── backend/              # FastAPI Application
│   ├── main.py           # Core API Endpoints
│   └── dashboard_data.json # Persistent System State
└── README.md             # This Documentation
```

---

## 📦 Installation & Setup

1. **Clone & Install**:
   ```bash
   cd frontend
   npm install
   ```

2. **Development Mode**:
   ```bash
   npm run dev
   ```

3. **Production Build**:
   ```bash
   npm run build
   ```

---

## 📝 Governance & Rules
- **Unique Identifiers**: The system uses `name` as the primary key for both Users and Projects.
- **Data Integrity**: All cross-references (e.g., User A assigned to Project B) are maintained via global state handlers to ensure zero data fragmentation.
- **Visual Standards**: All charts and cards must adhere to the **Orange/Green/Primary** design tokens defined in `index.css`.

---

## 🚩 Future Roadmap
- [ ] **SQL Integration**: Moving from JSON-based file persistence to a structured PostgreSQL/SQLite relational model.
- [ ] **Export Engine**: PDF/Excel generation for weekly governance report meetings.
- [ ] **Role-Based ACL**: Granular permissions for Admins vs. Project Owners.

---
*Created with focus on visual excellence and technical precision.*
