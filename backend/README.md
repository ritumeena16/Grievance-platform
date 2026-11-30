# Grievance Root-Cause Intelligence — Flask Backend

A Python + Flask + SQLite backend that powers the **Grievance Root-Cause
Intelligence & Repeat-Complaint Prevention** React frontend.

It provides REST APIs for dashboard statistics, complaint exploration,
repeat-complaint detection, ward hotspot analysis, root-cause analysis,
preventive action management, and CSV import.

---

## Tech Stack

| Tool        | Purpose                                      |
|-------------|----------------------------------------------|
| Python 3    | Programming language                          |
| Flask       | Lightweight web framework for the REST API   |
| SQLite      | File-based database (no separate server)      |
| Pandas      | CSV parsing & validation during import        |
| Flask-CORS  | Lets the React frontend call the API          |

---

## Folder Structure

```
backend/
├── app.py              # The Flask application — defines all REST API routes
├── database.py         # Creates the SQLite database and all tables
├── seed_data.py        # Generates realistic sample data and fills the database
├── analysis.py         # The "intelligence" engine: repeat detection, root-cause, hotspots
├── reference_data.py   # Static lookup data: departments, categories, wards, root causes
├── requirements.txt    # Python packages this backend needs
└── grievance.db        # The SQLite database file (created automatically)
```

### What each file does

- **`app.py`** — This is the entry point. Run it to start the API server.
  It defines every URL the frontend can call (e.g. `/api/dashboard`,
  `/api/complaints`, `/api/clusters`). CORS is enabled here so the
  React app can connect.

- **`database.py`** — Handles the SQLite database. It creates the
  tables (complaints, clusters, preventive actions, history, notes)
  and gives the rest of the code a way to open connections. The
  database file `grievance.db` is created automatically the first time.

- **`seed_data.py`** — Generates 120 realistic sample complaints in
  Hindi, Hinglish, and English, then runs the analysis engine to build
  clusters and preventive actions. Run this once after setup. The data
  is deterministic (same every run) so dashboard numbers stay stable.

- **`analysis.py`** — The core logic. It groups complaints by category
  + ward, detects duplicates (same problem within 7 days) and repeats
  (same problem after a prior resolution), computes severity, and
  generates explainable root-cause hypotheses with confidence levels.
  Every hypothesis is clearly labelled as **not a confirmed cause**.

- **`reference_data.py`** — All the constant lookup tables
  (departments, categories, wards, statuses, root-cause hypotheses,
  recommended actions). Keeping these in one place ensures the whole
  backend shares a single source of truth.

---

## Setup Instructions (Beginner-Friendly)

### 1. Make sure Python 3 is installed

Open a terminal and run:

```bash
python --version
```

You need Python 3.8 or newer. If it is not installed, download it from
https://www.python.org/downloads/

### 2. Install the required Python packages

From inside the `backend` folder:

```bash
cd backend
pip install -r requirements.txt
```

### 3. Create the database and fill it with sample data

```bash
python seed_data.py
```

You should see:

```
Resetting database...
Seeding reference data (departments, categories, wards)...
Generating 120 sample complaints...
Detecting repeat complaint clusters...
Generating preventive actions...
Done. Database is ready at backend/grievance.db
```

### 4. Start the API server

```bash
python app.py
```

You should see:

```
Starting Grievance Intelligence API on http://localhost:5000
```

The API is now running. Keep this terminal window open.

### 5. Test that it works

Open a new terminal and run:

```bash
curl http://localhost:5000/api/health
```

You should get:

```json
{"status": "ok", "time": "..."}
```

Now try the dashboard endpoint:

```bash
curl http://localhost:5000/api/dashboard
```

### 6. Connect the React frontend

The frontend already runs on its own port (usually 5173). The backend
runs on port 5000. CORS is enabled, so the frontend can call the API
directly. You can test any endpoint by visiting the URL in your
browser, for example:

```
http://localhost:5000/api/complaints
http://localhost:5000/api/clusters
http://localhost:5000/api/hotspots
```

---

## API Reference

| Method | Endpoint                          | Purpose                                      |
|--------|-----------------------------------|----------------------------------------------|
| GET    | `/api/health`                     | Sanity check                                 |
| GET    | `/api/dashboard`                  | KPIs + chart data for the overview page      |
| GET    | `/api/complaints`                 | All complaints (supports filter query params)|
| GET    | `/api/complaints/<id>`            | Single complaint with history & related      |
| GET    | `/api/clusters`                   | All repeat/duplicate complaint clusters      |
| GET    | `/api/clusters/<id>`              | Cluster detail + frequency chart             |
| GET    | `/api/clusters/<id>/root-cause`   | Root-cause analysis for a cluster            |
| GET    | `/api/hotspots?days=30`           | Ward-wise hotspot analysis (7/30/90)         |
| GET    | `/api/trends?granularity=daily`   | Complaint volume trend                       |
| GET    | `/api/departments`                | Department performance metrics               |
| GET    | `/api/categories`                 | Category distribution                        |
| GET    | `/api/emerging-issues`            | Rising complaint categories                  |
| GET    | `/api/actions`                    | All preventive actions                       |
| GET    | `/api/actions/<id>`               | Single action with notes & history           |
| PUT    | `/api/actions/<id>/status`        | Update action status                         |
| PUT    | `/api/actions/<id>/assign`        | Assign an officer to an action               |
| POST   | `/api/actions/<id>/notes`         | Add a note to an action                      |
| POST   | `/api/import/csv`                 | Upload & import a CSV file                   |
| GET    | `/api/sample-csv`                 | Download a sample CSV template               |

### Filter parameters for `/api/complaints`

| Param     | Example                | Description                     |
|-----------|------------------------|---------------------------------|
| search    | `?search=water`        | Search description/id/location  |
| dept      | `?dept=water`          | Filter by department id         |
| category  | `?category=roads`      | Filter by category id           |
| ward      | `?ward=w12`            | Filter by ward id               |
| status    | `?status=Resolved`     | Filter by status                |
| repeat    | `?repeat=Repeat`       | Filter by repeat type           |
| sort      | `?sort=date`           | Sort column                     |
| dir       | `?dir=desc`            | Sort direction (asc/desc)       |

Example:

```
GET /api/complaints?category=water&ward=w12&status=Resolved&sort=date&dir=desc
```

### Request bodies for POST/PUT

**Update status:**
```json
PUT /api/actions/ACT-2000/status
{ "status": "Approved", "by": "Aditya Mehta" }
```

**Assign officer:**
```json
PUT /api/actions/ACT-2000/assign
{ "officer": "Rajesh Sharma", "role": "Executive Engineer" }
```

**Add note:**
```json
POST /api/actions/ACT-2000/notes
{ "text": "Field visit scheduled for Monday", "author": "Aditya Mehta" }
```

**CSV import** — send a multipart form upload with field name `file`:
```bash
curl -F "file=@sample_complaints.csv" http://localhost:5000/api/import/csv
```

Or send JSON with raw CSV text:
```json
POST /api/import/csv
{ "csv": "id,description,category,ward,date\n..." }
```

---

## How Repeat Complaint Detection Works

The engine in `analysis.py` uses **transparent rules**, not machine
learning. Here is exactly what it does:

1. **Group** all complaints by (category, ward).
2. **Sort** each group by date (oldest first).
3. **Walk** through the sorted list. For each complaint, compare it to
   the one before it in the same group:
   - **Duplicate** — filed within **7 days** of the previous complaint
     in the same category + ward. This means multiple people reported
     the same incident quickly.
   - **Repeat** — filed **more than 7 days** after a previous complaint
     that was marked **Resolved**. This means the problem came back
     after it was supposedly fixed.
4. **Cluster** adjacent duplicate/repeat complaints together.
5. **Classify severity** by cluster size:
   - More than 4 complaints → Critical
   - More than 2 complaints → High
   - Otherwise → Medium

---

## How Root-Cause Analysis Works

For each cluster, the engine produces:

1. **Problem** — the recurring issue (from the sample complaint text).
2. **Evidence** — facts computed from the data (count, date range,
   frequency, recurrence after resolution).
3. **Possible Root Causes** — ranked hypotheses looked up from a
   human-authored table per category. Each has a **confidence level**
   (High / Medium / Low) set by an analyst.
4. **Recommended Actions** — practical preventive measures with
   expected impact, responsible department, and priority.
5. **Disclaimer** — every response includes this text:

   > "These are evidence-supported hypotheses generated from complaint
   > pattern analysis, not confirmed causes. Administrative field
   > verification is required before implementation."

The engine **never** claims a hypothesis is a confirmed fact.

---

## Resetting the Database

If you want to start fresh with clean sample data:

```bash
python seed_data.py
```

This deletes the existing `grievance.db` and recreates it with fresh
sample data. Any CSV-imported rows or action status changes will be
lost.

---

## Troubleshooting

**"ModuleNotFoundError: No module named 'flask'"**
You forgot to install the dependencies. Run `pip install -r requirements.txt`
from the `backend` folder.

**"Address already in use" on port 5000**
Another process is using port 5000. Either stop it or change the port
in `app.py` (last line: `app.run(port=5000)`).

**Frontend cannot reach the API**
Make sure the backend is running (`python app.py`) and CORS is enabled
(it is, by default). The frontend should call `http://localhost:5000`.

**Database is locked**
Make sure only one instance of the server is running. SQLite does not
handle concurrent writes well.
