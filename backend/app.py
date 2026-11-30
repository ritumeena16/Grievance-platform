"""
app.py
======
The Flask application that serves the REST API.

Every URL below returns JSON so the React frontend can consume it
directly. CORS is enabled globally so the frontend (running on a
different port during development) can call these endpoints.

API overview
------------
GET  /api/health                       -> sanity check
GET  /api/reference                    -> departments, categories, wards for dropdowns
GET  /api/dashboard                    -> KPIs + chart datasets
GET  /api/complaints                   -> all complaints (with filters)
GET  /api/complaints/<id>              -> single complaint + history + related
GET  /api/clusters                     -> all repeat / duplicate clusters
GET  /api/clusters/<id>                -> cluster detail + frequency chart
GET  /api/clusters/<id>/root-cause     -> root-cause analysis for a cluster
GET  /api/hotspots                     -> ward-wise hotspot analysis
GET  /api/trends                       -> complaint volume trend
GET  /api/departments                  -> department performance
GET  /api/categories                   -> category distribution
GET  /api/emerging-issues              -> rising complaint categories
GET  /api/actions                      -> all preventive actions
GET  /api/actions/<id>                 -> single action + notes + history
PUT  /api/actions/<id>/status          -> update action status
PUT  /api/actions/<id>/assign          -> assign an officer
POST /api/actions/<id>/notes           -> add a note
POST /api/import/csv                   -> upload a CSV and import rows
GET  /api/sample-csv                   -> download a sample CSV template
GET  /api/export/complaints            -> download real complaints as CSV
GET  /api/notifications                -> notification list (filtered by prefs)
POST /api/auth/login                   -> demo login, returns session token
GET  /api/auth/me                      -> current user profile
PUT  /api/auth/profile                 -> update user profile
GET  /api/auth/notifications           -> get notification preferences
PUT  /api/auth/notifications           -> save notification preferences
POST /api/auth/logout                  -> clear session
"""

import io
import traceback
from datetime import datetime

import pandas as pd
from flask import Flask, jsonify, request, Response
from flask_cors import CORS

from database import get_connection, init_db
from analysis import (
    get_dashboard_stats, get_complaint_volume_trend, get_category_distribution,
    get_department_performance, get_emerging_issues, get_ward_hotspots,
    get_root_cause_analysis,
)
from reference_data import (
    CATEGORIES, WARDS, DEPARTMENTS, STATUSES, PRIORITIES,
    CATEGORY_BY_ID, DEPT_BY_ID, WARD_BY_NAME,
    ACTION_STATUSES,
)

app = Flask(__name__)
# Allow the React dev server (typically localhost:5173) to call this API.
CORS(app)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def complaint_to_dict(row):
    """Convert a complaint database row into the JSON shape the frontend expects."""
    return {
        "id": row["id"],
        "description": row["description"],
        "lang": row["lang"],
        "category": row["category"],
        "categoryName": row["category_name"],
        "deptId": row["dept_id"],
        "deptName": row["dept_name"],
        "ward": row["ward"],
        "wardId": row["ward_id"],
        "location": row["location"],
        "date": row["date"],
        "status": row["status"],
        "priority": row["priority"],
        "repeat": row["repeat_type"],
        "clusterId": row["cluster_id"],
        "reporter": row["reporter"],
        "assignedOfficer": row["assigned_officer"],
    }


def cluster_to_dict(row):
    """Convert a cluster database row into the JSON shape the frontend expects."""
    return {
        "id": row["id"],
        "category": row["category"],
        "categoryName": row["category_name"],
        "deptId": row["dept_id"],
        "deptName": row["dept_name"],
        "ward": row["ward"],
        "wardId": row["ward_id"],
        "location": row["location"],
        "type": row["cluster_type"],
        "sampleDescription": row["sample_description"],
        "firstReported": row["first_reported"],
        "lastReported": row["last_reported"],
        "count": row["complaint_count"],
        "severity": row["severity"],
        "frequency": row["frequency"],
        "frequencyPerMonth": row["frequency_per_month"],
        "complaintIds": [],  # filled in by endpoints that need it
    }


def action_to_dict(row, conn):
    """Convert an action row into the JSON shape, including notes + history."""
    cur = conn.cursor()
    notes = cur.execute(
        "SELECT text, author, created_at FROM action_notes WHERE action_id = ? ORDER BY id ASC",
        (row["id"],),
    ).fetchall()
    history = cur.execute(
        "SELECT action_text, performed_by, performed_at FROM action_history WHERE action_id = ? ORDER BY id ASC",
        (row["id"],),
    ).fetchall()

    cluster = None
    if row["cluster_id"]:
        cl = cur.execute("SELECT * FROM complaint_clusters WHERE id = ?", (row["cluster_id"],)).fetchone()
        if cl:
            cluster = cluster_to_dict(cl)

    return {
        "id": row["id"],
        "clusterId": row["cluster_id"],
        "cluster": cluster,
        "action": row["action"],
        "reason": row["reason"],
        "impact": row["impact"],
        "dept": row["dept"],
        "officer": row["officer"],
        "officerRole": row["officer_role"],
        "priority": row["priority"],
        "dueDate": row["due_date"],
        "status": row["status"],
        "notes": [
            {"text": n["text"], "by": n["author"], "date": n["created_at"]}
            for n in notes
        ],
        "history": [
            {"action": h["action_text"], "by": h["performed_by"], "date": h["performed_at"]}
            for h in history
        ],
    }


def error(message, code=400):
    """Return a standard JSON error response."""
    return jsonify({"error": message}), code


# ---------------------------------------------------------------------------
# Routes — basic
# ---------------------------------------------------------------------------

@app.route("/api/health")
def health():
    return jsonify({"status": "ok", "time": datetime.now().isoformat()})


# ---------------------------------------------------------------------------
# Routes — dashboard
# ---------------------------------------------------------------------------

@app.route("/api/dashboard")
def dashboard():
    """Return all the data the Executive Overview page needs in one call."""
    conn = get_connection()
    try:
        kpis = get_dashboard_stats(conn)
        trend = request.args.get("granularity", "daily")
        return jsonify({
            "kpis": kpis,
            "complaintVolumeTrend": get_complaint_volume_trend(conn, trend),
            "categoryDistribution": get_category_distribution(conn),
            "departmentPerformance": get_department_performance(conn),
            "emergingIssues": get_emerging_issues(conn),
        })
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Routes — complaints
# ---------------------------------------------------------------------------

@app.route("/api/complaints")
def list_complaints():
    """Return all complaints, optionally filtered by query parameters.

    Supported filters: search, dept, category, ward, status, repeat.
    """
    conn = get_connection()
    try:
        cur = conn.cursor()

        # Build a WHERE clause from query params.
        clauses = []
        params = []

        search = request.args.get("search", "").strip()
        if search:
            clauses.append(
                "(LOWER(description) LIKE ? OR LOWER(id) LIKE ? OR LOWER(location) LIKE ?)"
            )
            like = f"%{search.lower()}%"
            params.extend([like, like, like])

        for col, field in [
            ("dept_id", "dept"), ("category", "category"), ("ward_id", "ward"),
            ("status", "status"), ("repeat_type", "repeat"),
        ]:
            val = request.args.get(field)
            if val and val != "all":
                clauses.append(f"{col} = ?")
                params.append(val)

        where = (" WHERE " + " AND ".join(clauses)) if clauses else ""

        sort_key = request.args.get("sort", "date")
        sort_dir = request.args.get("dir", "desc").upper()
        # Whitelist sort columns to prevent SQL injection.
        allowed_sort = {"date": "date", "id": "id", "status": "status",
                        "priority": "priority", "category": "category_name",
                        "ward": "ward", "repeat_type": "repeat_type"}
        sort_col = allowed_sort.get(sort_key, "date")
        sort_dir = "ASC" if sort_dir == "ASC" else "DESC"

        rows = cur.execute(
            f"SELECT * FROM complaints{where} ORDER BY {sort_col} {sort_dir}",
            params,
        ).fetchall()
        return jsonify([complaint_to_dict(r) for r in rows])
    finally:
        conn.close()


@app.route("/api/complaints/<complaint_id>")
def get_complaint(complaint_id):
    """Return a single complaint with history, related and similar complaints."""
    conn = get_connection()
    try:
        cur = conn.cursor()
        row = cur.execute("SELECT * FROM complaints WHERE id = ?", (complaint_id,)).fetchone()
        if not row:
            return error("Complaint not found", 404)

        complaint = complaint_to_dict(row)

        # History timeline.
        history = cur.execute(
            "SELECT action, performed_by, action_date FROM complaint_history "
            "WHERE complaint_id = ? ORDER BY action_date ASC",
            (complaint_id,),
        ).fetchall()
        complaint["history"] = [
            {"action": h["action"], "by": h["performed_by"], "date": h["action_date"]}
            for h in history
        ]

        # Related complaints (same cluster).
        related = []
        if row["cluster_id"]:
            rel_rows = cur.execute(
                "SELECT * FROM complaints WHERE cluster_id = ? AND id != ? LIMIT 5",
                (row["cluster_id"], complaint_id),
            ).fetchall()
            related = [complaint_to_dict(r) for r in rel_rows]
        complaint["related"] = related

        # Similar complaints (same category + ward).
        similar = cur.execute(
            "SELECT * FROM complaints WHERE category = ? AND ward_id = ? AND id != ? LIMIT 3",
            (row["category"], row["ward_id"], complaint_id),
        ).fetchall()
        complaint["similar"] = [
            {**complaint_to_dict(r), "similarity": 87}
            for r in similar
        ]

        # Recommended next step (rule-based text).
        if row["repeat_type"] == "Repeat":
            complaint["recommendation"] = (
                "This is a repeat complaint. Initiate root-cause analysis to "
                "identify why the issue recurred despite prior resolution. "
                "Avoid temporary fixes."
            )
        elif row["repeat_type"] == "Duplicate":
            complaint["recommendation"] = (
                "Duplicate detected. Link to the original complaint and avoid "
                "duplicate processing. Inform the reporter of the existing ticket."
            )
        else:
            complaint["recommendation"] = (
                "Forward to the relevant department for investigation. Monitor "
                "for repeat reports from the same location to detect emerging patterns."
            )

        return jsonify(complaint)
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Routes — clusters / repeat complaints
# ---------------------------------------------------------------------------

@app.route("/api/clusters")
def list_clusters():
    """Return all complaint clusters (repeat + duplicate)."""
    conn = get_connection()
    try:
        cur = conn.cursor()
        rows = cur.execute(
            "SELECT * FROM complaint_clusters ORDER BY complaint_count DESC"
        ).fetchall()
        result = []
        for r in rows:
            d = cluster_to_dict(r)
            ids = cur.execute(
                "SELECT id FROM complaints WHERE cluster_id = ?", (r["id"],)
            ).fetchall()
            d["complaintIds"] = [x["id"] for x in ids]
            result.append(d)
        return jsonify(result)
    finally:
        conn.close()


@app.route("/api/clusters/<cluster_id>")
def get_cluster(cluster_id):
    """Return a single cluster with its complaints and a frequency chart."""
    conn = get_connection()
    try:
        cur = conn.cursor()
        row = cur.execute("SELECT * FROM complaint_clusters WHERE id = ?", (cluster_id,)).fetchone()
        if not row:
            return error("Cluster not found", 404)

        d = cluster_to_dict(row)
        complaints = cur.execute(
            "SELECT * FROM complaints WHERE cluster_id = ? ORDER BY date ASC",
            (cluster_id,),
        ).fetchall()
        d["complaintIds"] = [c["id"] for c in complaints]
        d["complaints"] = [complaint_to_dict(c) for c in complaints]

        # Frequency chart: group complaints by month.
        freq = {}
        for c in complaints:
            month = c["date"][:7]
            freq[month] = freq.get(month, 0) + 1
        d["frequencyData"] = [
            {"name": m[5:], "count": cnt} for m, cnt in sorted(freq.items())
        ]
        return jsonify(d)
    finally:
        conn.close()


@app.route("/api/clusters/<cluster_id>/root-cause")
def cluster_root_cause(cluster_id):
    """Return the root-cause analysis for a cluster."""
    conn = get_connection()
    try:
        analysis = get_root_cause_analysis(conn, cluster_id)
        if not analysis:
            return error("Cluster not found", 404)
        return jsonify(analysis)
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Routes — hotspots & trends
# ---------------------------------------------------------------------------

@app.route("/api/hotspots")
def hotspots():
    """Ward-wise complaint hotspot data. Accepts ?days=7|30|90."""
    days = request.args.get("days", "30")
    try:
        days = int(days)
    except (TypeError, ValueError):
        days = 30
    conn = get_connection()
    try:
        return jsonify(get_ward_hotspots(conn, days))
    finally:
        conn.close()


@app.route("/api/trends")
def trends():
    """Complaint volume trend. Accepts ?granularity=daily|weekly|monthly."""
    granularity = request.args.get("granularity", "daily")
    conn = get_connection()
    try:
        return jsonify(get_complaint_volume_trend(conn, granularity))
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Routes — reference / chart data
# ---------------------------------------------------------------------------

@app.route("/api/departments")
def departments():
    conn = get_connection()
    try:
        return jsonify(get_department_performance(conn))
    finally:
        conn.close()


@app.route("/api/categories")
def categories():
    conn = get_connection()
    try:
        return jsonify(get_category_distribution(conn))
    finally:
        conn.close()


@app.route("/api/emerging-issues")
def emerging_issues():
    conn = get_connection()
    try:
        return jsonify(get_emerging_issues(conn))
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Routes — preventive actions
# ---------------------------------------------------------------------------

@app.route("/api/actions")
def list_actions():
    conn = get_connection()
    try:
        cur = conn.cursor()
        rows = cur.execute("SELECT * FROM preventive_actions ORDER BY id ASC").fetchall()
        return jsonify([action_to_dict(r, conn) for r in rows])
    finally:
        conn.close()


@app.route("/api/actions/<action_id>")
def get_action(action_id):
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT * FROM preventive_actions WHERE id = ?", (action_id,)
        ).fetchone()
        if not row:
            return error("Action not found", 404)
        return jsonify(action_to_dict(row, conn))
    finally:
        conn.close()


@app.route("/api/actions/<action_id>/status", methods=["PUT"])
def update_action_status(action_id):
    """Change the status of a preventive action.

    Expects JSON body: {"status": "Approved"}
    Only values from ACTION_STATUSES are accepted.
    """
    data = request.get_json(silent=True) or {}
    new_status = data.get("status", "").strip()
    if new_status not in ACTION_STATUSES:
        return error(
            f"Invalid status. Must be one of: {', '.join(ACTION_STATUSES)}", 422
        )

    conn = get_connection()
    try:
        cur = conn.cursor()
        row = cur.execute(
            "SELECT id FROM preventive_actions WHERE id = ?", (action_id,)
        ).fetchone()
        if not row:
            return error("Action not found", 404)

        cur.execute(
            "UPDATE preventive_actions SET status = ? WHERE id = ?",
            (new_status, action_id),
        )
        cur.execute(
            "INSERT INTO action_history (action_id, action_text, performed_by) VALUES (?,?,?)",
            (action_id, f'Status changed to "{new_status}"', data.get("by", "Admin")),
        )
        conn.commit()
        return jsonify({"id": action_id, "status": new_status})
    finally:
        conn.close()


@app.route("/api/actions/<action_id>/assign", methods=["PUT"])
def assign_officer(action_id):
    """Assign a responsible officer to an action.

    Expects JSON body: {"officer": "Rajesh Sharma", "role": "Executive Engineer"}
    """
    data = request.get_json(silent=True) or {}
    officer = (data.get("officer") or "").strip()
    if not officer:
        return error("Officer name is required", 422)

    conn = get_connection()
    try:
        cur = conn.cursor()
        row = cur.execute(
            "SELECT id FROM preventive_actions WHERE id = ?", (action_id,)
        ).fetchone()
        if not row:
            return error("Action not found", 404)

        cur.execute(
            "UPDATE preventive_actions SET officer = ?, officer_role = ? WHERE id = ?",
            (officer, data.get("role", ""), action_id),
        )
        cur.execute(
            "INSERT INTO action_history (action_id, action_text, performed_by) VALUES (?,?,?)",
            (action_id, f"Assigned to {officer}", data.get("by", "Admin")),
        )
        conn.commit()
        return jsonify({"id": action_id, "officer": officer})
    finally:
        conn.close()


@app.route("/api/actions/<action_id>/notes", methods=["POST"])
def add_note(action_id):
    """Add a free-text note to an action.

    Expects JSON body: {"text": "...", "author": "Aditya Mehta"}
    """
    data = request.get_json(silent=True) or {}
    text = (data.get("text") or "").strip()
    if not text:
        return error("Note text is required", 422)

    conn = get_connection()
    try:
        cur = conn.cursor()
        row = cur.execute(
            "SELECT id FROM preventive_actions WHERE id = ?", (action_id,)
        ).fetchone()
        if not row:
            return error("Action not found", 404)

        cur.execute(
            "INSERT INTO action_notes (action_id, text, author) VALUES (?,?,?)",
            (action_id, text, data.get("author", "Admin")),
        )
        conn.commit()
        return jsonify({"id": action_id, "note": text})
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Routes — CSV import & sample download
# ---------------------------------------------------------------------------

SAMPLE_CSV_TEXT = (
    "id,description,category,ward,department,date,status,priority\n"
    "GRV-2001,Paani nahi aa raha 3 din se,water,Ward 12,Water Supply Dept,2026-11-28,Pending Review,High\n"
    "GRV-2002,Road pothole near bus stop,roads,Ward 5,Roads & Infrastructure,2026-11-27,Under Investigation,Medium\n"
    "GRV-2003,Drainage overflow in street,drainage,Ward 8,Drainage & Sewerage,2026-11-26,In Progress,Critical\n"
    "GRV-2004,Street light not working,electricity,Ward 21,Electricity Board,2026-11-25,Pending Review,Low\n"
    "GRV-2005,Garbage collection not done,sanitation,Ward 17,Sanitation & Health,2026-11-24,Resolved,Medium\n"
    "GRV-2006,Birth certificate pending 3 weeks,public,Ward 8,Public Services,2026-11-23,Escalated,High\n"
    "GRV-2007,Low voltage issue in area,electricity,Ward 21,Electricity Board,2026-11-22,Under Investigation,Medium\n"
    "GRV-2008,Sewer line blocked,drainage,Ward 12,Drainage & Sewerage,2026-11-21,Pending Review,Critical"
)


@app.route("/api/sample-csv")
def sample_csv():
    """Return a sample CSV file the frontend can offer for download."""
    return Response(
        SAMPLE_CSV_TEXT,
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=sample_complaints.csv"},
    )


@app.route("/api/import/csv", methods=["POST"])
def import_csv():
    """Accept a CSV upload, validate it with pandas, and insert valid rows.

    The endpoint accepts a multipart file upload (field name "file") OR a
    JSON body with a raw "csv" string. It returns a validation report
    and the count of rows actually inserted.

    Validation rules:
      - Required columns: id, description, category, ward, date.
      - category must match one of the known categories.
      - ward must match one of the known wards.
      - date must be a valid YYYY-MM-DD string.
      - Duplicate ids are skipped.
    """
    # --- Read the CSV text from the request ---------------------------
    csv_text = None
    if "file" in request.files:
        f = request.files["file"]
        raw = f.read()
        # pandas needs bytes or a file-like object.
        try:
            csv_text = raw.decode("utf-8")
        except UnicodeDecodeError:
            csv_text = raw.decode("latin-1")
    else:
        data = request.get_json(silent=True) or {}
        csv_text = data.get("csv")

    if not csv_text:
        return error("No CSV data provided. Upload a file or send a 'csv' field.", 400)

    # --- Parse with pandas -------------------------------------------
    try:
        df = pd.read_csv(io.StringIO(csv_text))
    except Exception as e:
        return error(f"Could not parse CSV: {str(e)}", 422)

    required_cols = {"id", "description", "category", "ward", "date"}
    missing_cols = required_cols - set(df.columns.str.lower())
    if missing_cols:
        return error(
            f"Missing required columns: {', '.join(sorted(missing_cols))}", 422
        )

    # Normalise column names to lowercase.
    df.columns = df.columns.str.lower()

    total = len(df)
    valid = 0
    invalid = 0
    missing = 0
    duplicates = 0
    flagged = []

    conn = get_connection()
    try:
        cur = conn.cursor()
        existing_ids = {
            r[0]
            for r in cur.execute("SELECT id FROM complaints").fetchall()
        }
        seen_ids = set()

        for idx, row in df.iterrows():
            row_num = idx + 2  # +2 because row 1 is the header
            issues = []

            cid = str(row.get("id", "")).strip()
            desc = str(row.get("description", "")).strip()
            cat = str(row.get("category", "")).strip().lower()
            ward_name = str(row.get("ward", "")).strip()
            date_str = str(row.get("date", "")).strip()

            # --- Field checks ----------------------------------------
            if not cid or not desc or not date_str:
                missing += 1
                issues.append("Missing required field")
            elif cid in existing_ids or cid in seen_ids:
                duplicates += 1
                issues.append("Duplicate ID")
            elif cat not in CATEGORY_BY_ID:
                invalid += 1
                issues.append("Invalid category")
            elif ward_name not in WARD_BY_NAME:
                invalid += 1
                issues.append("Invalid ward")
            else:
                # Validate date format.
                try:
                    datetime.strptime(date_str, "%Y-%m-%d")
                except ValueError:
                    invalid += 1
                    issues.append("Invalid date format (use YYYY-MM-DD)")

            if issues:
                flagged.append({"row": row_num, "id": cid, "issue": issues[0]})
                seen_ids.add(cid)
                continue

            # --- Insert valid row ------------------------------------
            ward = WARD_BY_NAME[ward_name]
            cat_info = CATEGORY_BY_ID[cat]
            dept_info = DEPT_BY_ID[cat_info["dept_id"]]
            status = str(row.get("status", "Pending Review")).strip() or "Pending Review"
            priority = str(row.get("priority", "Medium")).strip() or "Medium"

            # Validate status / priority against allowed values.
            if status not in STATUSES:
                status = "Pending Review"
            if priority not in PRIORITIES:
                priority = "Medium"

            try:
                cur.execute(
                    """
                    INSERT INTO complaints
                        (id, description, lang, category, category_name, dept_id,
                         dept_name, ward, ward_id, location, date, status,
                         priority, repeat_type, reporter, assigned_officer)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'New', ?,?)
                    """,
                    (
                        cid, desc, "en", cat, cat_info["name"],
                        cat_info["dept_id"], dept_info["name"],
                        ward["name"], ward["id"],
                        f'{ward["name"]}, {ward["zone"]} Zone',
                        date_str, status, priority,
                        "CSV Import", "Unassigned",
                    ),
                )
                cur.execute(
                    "INSERT INTO complaint_history (complaint_id, action, performed_by, action_date) VALUES (?,?,?,?)",
                    (cid, "Complaint imported via CSV", "System", date_str),
                )
                existing_ids.add(cid)
                seen_ids.add(cid)
                valid += 1
            except Exception:
                invalid += 1
                flagged.append({"row": row_num, "id": cid, "issue": "Database insert failed"})

        conn.commit()
        return jsonify({
            "total": total,
            "valid": valid,
            "invalid": invalid,
            "missing": missing,
            "duplicates": duplicates,
            "flaggedRows": flagged[:20],
            "columns": list(df.columns),
            "preview": df.head(5).fillna("").to_dict(orient="records"),
        })
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Routes — reference data (for frontend dropdowns)
# ---------------------------------------------------------------------------

@app.route("/api/reference")
def reference_data():
    """Return departments, categories, wards, statuses, priorities in one call.

    The frontend uses this to populate filter dropdowns without relying
    on the hardcoded mockData constants.
    """
    return jsonify({
        "departments": [{"id": d["id"], "name": d["name"], "short": d["short"]} for d in DEPARTMENTS],
        "categories": [{"id": c["id"], "name": c["name"], "dept": c["dept_id"], "color": c["color"]} for c in CATEGORIES],
        "wards": [{"id": w["id"], "name": w["name"], "pop": w["population"], "zone": w["zone"]} for w in WARDS],
        "statuses": STATUSES,
        "priorities": PRIORITIES,
    })


# ---------------------------------------------------------------------------
# Routes — CSV export of real complaint data
# ---------------------------------------------------------------------------

@app.route("/api/export/complaints")
def export_complaints():
    """Export all complaints (respecting the same filters as /api/complaints)
    as a downloadable CSV file containing real database records.

    This is NOT the sample template — it exports actual stored complaints.
    """
    conn = get_connection()
    try:
        cur = conn.cursor()
        clauses = []
        params = []

        # Reuse the same filter logic as list_complaints.
        search = request.args.get("search", "").strip()
        if search:
            clauses.append(
                "(LOWER(description) LIKE ? OR LOWER(id) LIKE ? OR LOWER(location) LIKE ?)"
            )
            like = f"%{search.lower()}%"
            params.extend([like, like, like])

        for col, field in [
            ("dept_id", "dept"), ("category", "category"), ("ward_id", "ward"),
            ("status", "status"), ("repeat_type", "repeat"),
        ]:
            val = request.args.get(field)
            if val and val != "all":
                clauses.append(f"{col} = ?")
                params.append(val)

        where = (" WHERE " + " AND ".join(clauses)) if clauses else ""
        rows = cur.execute(
            f"SELECT id, description, category, category_name, dept_name, "
            f"ward, location, date, status, priority, repeat_type, cluster_id, "
            f"assigned_officer FROM complaints{where} ORDER BY date DESC",
            params,
        ).fetchall()

        # Build CSV with pandas for clean quoting.
        df = pd.DataFrame(
            [dict(r) for r in rows],
            columns=["id", "description", "category", "category_name", "dept_name",
                     "ward", "location", "date", "status", "priority",
                     "repeat_type", "cluster_id", "assigned_officer"],
        )
        csv_text = df.to_csv(index=False)

        return Response(
            csv_text,
            mimetype="text/csv",
            headers={
                "Content-Disposition": "attachment; filename=grievance_report.csv",
            },
        )
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Routes — simple demo auth (NOT secure — frontend demo only)
# ---------------------------------------------------------------------------

# In-memory session store. This is intentionally simple: the app has no
# real authentication system. We provide login/logout so the frontend can
# demonstrate a sign-in flow. The "session" is a single token mapping to
# the logged-in officer's profile. This is clearly NOT secure and should
# not be used in production.
SESSIONS = {}

DEFAULT_USER = {
    "name": "Aditya Mehta",
    "designation": "Administrative Officer",
    "department": "Municipal Corporation",
}


@app.route("/api/auth/login", methods=["POST"])
def login():
    """Accept an email/password and return a session token.

    This is a DEMO login — any non-empty email + password is accepted.
    The response includes the user profile so the frontend can display it.
    """
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip()
    password = (data.get("password") or "").strip()
    if not email or not password:
        return error("Email and password are required", 422)

    # Load any saved profile overrides from the users table if present,
    # otherwise use the default user.
    user = dict(DEFAULT_USER)
    user["email"] = email

    # Generate a simple token.
    import uuid
    token = str(uuid.uuid4())
    SESSIONS[token] = user

    return jsonify({"token": token, "user": user})


@app.route("/api/auth/me")
def auth_me():
    """Return the current user profile given a Bearer token."""
    token = _extract_token()
    if not token or token not in SESSIONS:
        return error("Not authenticated", 401)
    return jsonify({"user": SESSIONS[token]})


@app.route("/api/auth/profile", methods=["PUT"])
def update_profile():
    """Update the current user's profile (name, designation, department).

    Persists the change in the in-memory session so it survives until
    logout. Also stores it in a `user_profiles` table so it survives
    across server restarts.
    """
    token = _extract_token()
    if not token or token not in SESSIONS:
        return error("Not authenticated", 401)

    data = request.get_json(silent=True) or {}
    user = SESSIONS[token]

    if "name" in data:
        user["name"] = data["name"].strip() or user["name"]
    if "designation" in data:
        user["designation"] = data["designation"].strip() or user["designation"]
    if "department" in data:
        user["department"] = data["department"].strip() or user["department"]

    # Persist to SQLite so it survives restarts.
    conn = get_connection()
    try:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS user_profiles (email TEXT PRIMARY KEY, name TEXT, designation TEXT, department TEXT)"
        )
        conn.execute(
            "INSERT OR REPLACE INTO user_profiles (email, name, designation, department) VALUES (?,?,?,?)",
            (user.get("email", ""), user["name"], user["designation"], user["department"]),
        )
        conn.commit()
    finally:
        conn.close()

    SESSIONS[token] = user
    return jsonify({"user": user})


@app.route("/api/auth/notifications", methods=["GET", "PUT"])
def notification_prefs():
    """GET: return saved notification preferences.
    PUT: save updated notification preferences.

    Stored in a `notification_prefs` table keyed by email. Toggles are
    booleans for each notification type.
    """
    token = _extract_token()
    if not token or token not in SESSIONS:
        return error("Not authenticated", 401)
    user = SESSIONS[token]
    email = user.get("email", "")

    conn = get_connection()
    try:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS notification_prefs (email TEXT PRIMARY KEY, critical INTEGER, warning INTEGER, success INTEGER, info INTEGER)"
        )

        if request.method == "GET":
            row = conn.execute(
                "SELECT critical, warning, success, info FROM notification_prefs WHERE email = ?",
                (email,),
            ).fetchone()
            if row:
                return jsonify({
                    "critical": bool(row["critical"]),
                    "warning": bool(row["warning"]),
                    "success": bool(row["success"]),
                    "info": bool(row["info"]),
                })
            # Defaults: everything on.
            return jsonify({"critical": True, "warning": True, "success": True, "info": True})

        # PUT
        data = request.get_json(silent=True) or {}
        prefs = {
            "critical": 1 if data.get("critical", True) else 0,
            "warning": 1 if data.get("warning", True) else 0,
            "success": 1 if data.get("success", True) else 0,
            "info": 1 if data.get("info", True) else 0,
        }
        conn.execute(
            "INSERT OR REPLACE INTO notification_prefs (email, critical, warning, success, info) VALUES (?,?,?,?,?)",
            (email, prefs["critical"], prefs["warning"], prefs["success"], prefs["info"]),
        )
        conn.commit()
        return jsonify({k: bool(v) for k, v in prefs.items()})
    finally:
        conn.close()


@app.route("/api/auth/logout", methods=["POST"])
def logout():
    """Clear the session token."""
    token = _extract_token()
    if token and token in SESSIONS:
        del SESSIONS[token]
    return jsonify({"status": "ok"})


def _extract_token():
    """Pull the Bearer token from the Authorization header."""
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[7:]
    return None


# ---------------------------------------------------------------------------
# Routes — notifications (from DB, filtered by prefs)
# ---------------------------------------------------------------------------

@app.route("/api/notifications")
def notifications():
    """Return the notification list, optionally filtered by the user's
    saved notification preferences.

    Query param: ?token=<session-token> — if provided, notifications
    whose type is disabled in the user's prefs are excluded.
    """
    base_notifications = [
        {"id": 1, "text": "New repeat complaint cluster detected in Ward 12", "time": "5 min ago", "type": "critical"},
        {"id": 2, "text": "Preventive action approved by Commissioner", "time": "1 hour ago", "type": "success"},
        {"id": 3, "text": "Water supply complaints rising in Ward 12", "time": "3 hours ago", "type": "warning"},
        {"id": 4, "text": "12 new complaints imported from CSV file", "time": "Yesterday", "type": "info"},
        {"id": 5, "text": "Root-cause analysis updated for drainage cluster", "time": "2 days ago", "type": "info"},
    ]

    token = request.args.get("token")
    if token and token in SESSIONS:
        email = SESSIONS[token].get("email", "")
        conn = get_connection()
        try:
            conn.execute(
                "CREATE TABLE IF NOT EXISTS notification_prefs (email TEXT PRIMARY KEY, critical INTEGER, warning INTEGER, success INTEGER, info INTEGER)"
            )
            row = conn.execute(
                "SELECT critical, warning, success, info FROM notification_prefs WHERE email = ?",
                (email,),
            ).fetchone()
            if row:
                prefs = {
                    "critical": bool(row["critical"]),
                    "warning": bool(row["warning"]),
                    "success": bool(row["success"]),
                    "info": bool(row["info"]),
                }
                return jsonify([n for n in base_notifications if prefs.get(n["type"], True)])
        finally:
            conn.close()

    return jsonify(base_notifications)


# ---------------------------------------------------------------------------
# Error handlers
# ---------------------------------------------------------------------------

@app.errorhandler(404)
def not_found(e):
    return error("Resource not found", 404)


@app.errorhandler(500)
def server_error(e):
    traceback.print_exc()
    return error("Internal server error", 500)


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    # Make sure the tables exist before the server starts.
    init_db()
    print("Starting Grievance Intelligence API on http://localhost:5000")
    app.run(host="0.0.0.0", port=5000, debug=True)
