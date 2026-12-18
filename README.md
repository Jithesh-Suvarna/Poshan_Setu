# Smart Anganwadi Nutrition System

An offline-first, locally running child growth monitoring, WHO anthropometric screening, Indian nutrition analysis, and rule-based meal planning platform designed for Anganwadi centres in India (ages 6 months to 6 years).

> **Academic & Local Prototype Notice:** This software is an academic and local community health prototype. Anthropometric Z-scores are screening indicators based on WHO Child Growth Standards—not standalone medical diagnoses. Always refer flagged children to qualified healthcare personnel (PHC / ANM / Nutrition Rehabilitation Centre).

---

## Demo Login Credentials (Local Demonstration Accounts)

These demonstration accounts are pre-seeded automatically into `backend/data/anganwadi.db` on first startup:

| Role | Email | Password | Access Scope |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@anganwadi.local` | `Admin@123` | Centres, workers, parents, food database, datasets, reports, roles, settings, DB backup/restore |
| **Anganwadi Worker** | `worker@anganwadi.local` | `Worker@123` | Child registry, growth monitoring, nutrition analysis, meal planner, food DB, recipes, distributions, reports |
| **Parent / Guardian** | `parent@anganwadi.local` | `Parent@123` | Linked children only (`AWC-2026-001`, `AWC-2026-002`), growth charts, shared meal plans, education, reminders |

*(Per privacy requirements, these credentials are documented here in `README.md` and intentionally omitted from the public login screen.)*

---

## Local Installation & Quick Start (Windows)

### Option A: Single-Command Local Full-Stack Mode (Recommended)
Prerequisites: **Node.js 20+**

1. Double-click `setup.bat` (or run `npm install` in Command Prompt / PowerShell).
2. Double-click `start.bat` (or run `npm run dev`).
3. Open **http://localhost:3000** in your browser.
   - All data persists locally in `backend/data/anganwadi.db` across restarts.

### Option B: Python FastAPI + Vite Mode (Port 8000 + Port 5173)
Prerequisites: **Python 3.11+** and **Node.js 20+**

1. Run `setup.bat` to install Node packages and Python packages (`backend/requirements.txt`).
2. Start the FastAPI server:
   ```cmd
   backend\.venv\Scripts\uvicorn.exe backend.main:app --host 127.0.0.1 --port 8000
   ```
3. In a second terminal, start Vite on port `5173` proxying `/api` to FastAPI:
   ```cmd
   set VITE_API_PROXY=http://127.0.0.1:8000
   npx vite --port 5173
   ```
4. Open **http://localhost:5173**.

---

## Netlify Deployment

Netlify publishes only the Vite frontend. It uses Bun 1.3.12 with the committed lockfile and skips dependency install scripts because the static build does not use the local Express server's `better-sqlite3` binding. Keep install scripts enabled for local full-stack setup as described above.

The static deploy does not run the Express or FastAPI backend. Features that call `/api`, including login and dashboards, require a separate backend; use local full-stack mode to test them.

## Database Persistence, Backup & Restore

- **Database Location:** `backend/data/anganwadi.db` (SQLite 3 with foreign keys enabled and 18 relational tables).
- **In-App Backup:** Sign in as **Administrator** → **Settings** → click **Download SQLite Backup (.db)** to export a clean checkpointed `.db` snapshot.
- **In-App Restore:** Sign in as **Administrator** → **Settings** → **Restore from .db File**, upload a valid `.db` backup (verified against SQLite header and required schema tables before replacing).
- **Manual Backup:** Stop the server and copy `backend/data/anganwadi.db` to a safe folder.

---

## Implemented Features

1. **Public Website Pages:** Home (with sourced NFHS-5 2019–21 India indicators), About Us, Nutrition Knowledge, Healthy Indian Recipes (ingredient-calculated), Parent Awareness & FAQs, Contact & Feedback (persisted to SQLite).
2. **Role-Based Authentication & Access Control:** `bcryptjs` password hashing, signed JWT Bearer sessions held in memory, parent self-registration with optional Child ID verification, password change, and backend enforcement restricting parents strictly to linked children.
3. **Child Management:** Unique `AWC-YYYY-NNN` Child IDs, full profile with demographics, parent details, dietary preferences, allergies, search, centre/gender/follow-up filters, pagination, and safe archiving.
4. **WHO Growth Monitoring:** WHO 2006 (0–60m) & WHO 2007 (61–72m) LMS Z-score computation for Weight-for-Age, Height-for-Age, Weight-for-Height (45–120 cm), and BMI-for-Age, recumbent-to-standing 0.7 cm conversion, Recharts growth curves against WHO Median / ±2 SD, and automated follow-up flagging.
5. **Nutrition Analysis:** Separates measured anthropometric data, worker-entered dietary recall estimates, potential gaps, and age-appropriate Indian food group recommendations.
6. **Rule-Based AI-Assisted Indian Meal Planner:** Generates 5-meal daily plans (Breakfast, Morning Snack, Lunch, Evening Snack, Dinner) using local Indian foods (ragi, rice, moong dal, palak, papaya, curd, eggs), enforcing allergen exclusions, age-safety rules, regional preferences, and INR budget targets. Supports slot regeneration, ingredient replacement with live recalculation, side-by-side plan comparison, saving, and PDF export.
7. **Food Database & CSV/Excel Dataset Import:** Searchable Indian food table retaining source citations and demonstration vs verified flags, multi-food Recharts comparison, custom CRUD, CSV template download, and `.csv`/`.xlsx` upload with column validation & preview before commit.
8. **Recipe Management & Meal Distribution:** Dynamic ingredient-based nutrient calculation, daily child-wise meal & Take-Home Ration distribution logging, and attendance tracking.
9. **Reports, Notifications & Admin Panel:** Filterable reports with PDF, Excel, and print export; in-app notifications & follow-up alerts; Admin management for Centres, Workers, Parents, Parent-Child links, Datasets, Audit Logs, and Settings.

---

## Limitations & Future Improvements

- **WHO LMS Table Resolution:** Currently uses key monthly/6-month WHO LMS anchor points with linear interpolation; loading full day-by-day WHO Anthro CSV tables into `backend/data/datasets/` can further refine single-day infant precision.
- **Nutrient Completeness:** Demonstration food records include major Indian staples; micronutrients not listed for a specific food item are marked as partial data rather than estimated. Importing official ICMR-NIN IFCT datasets expands coverage.
- **Offline Multi-Device Sync:** Designed for single-centre local operation on one laptop; future iterations could add encrypted LAN sync or periodic export packages between Anganwadi centres and block offices.
