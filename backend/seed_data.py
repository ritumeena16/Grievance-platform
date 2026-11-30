"""
seed_data.py
============
Generates realistic sample data for the platform and writes it into
the SQLite database.

The generator is deterministic (uses a fixed seed) so the same data is
produced every run — important for a demo where the numbers shown on
the dashboard must stay stable after a refresh.

Run it from the command line:
    python seed_data.py

It will:
  1. Reset (recreate) the database tables.
  2. Insert reference data (departments, categories, wards).
  3. Generate 120 complaints with history.
  4. Run the repeat-complaint detector to build clusters.
  5. Generate preventive actions from the clusters.
"""

import random
from datetime import date, timedelta

from database import get_connection, reset_db
from reference_data import (
    DEPARTMENTS, CATEGORIES, WARDS, STATUSES, PRIORITIES,
    COMPLAINT_DESCRIPTIONS, OFFICERS,
    DEPT_BY_ID, CATEGORY_BY_ID,
)
from analysis import detect_clusters, generate_preventive_actions

# Fixed seed so the sample data is identical every run.
random.seed(42)

# Base date used for generating complaint dates.
BASE_DATE = date(2026, 11, 30)


def _day_offset(n):
    """Return a date string YYYY-MM-DD that is n days before BASE_DATE."""
    return (BASE_DATE - timedelta(days=n)).isoformat()


def _pick(seq):
    return random.choice(seq)


def seed_reference_data(conn):
    """Insert the lookup tables (departments, categories, wards)."""
    cur = conn.cursor()
    for d in DEPARTMENTS:
        cur.execute(
            "INSERT OR IGNORE INTO departments (id, name, short) VALUES (?,?,?)",
            (d["id"], d["name"], d["short"]),
        )
    for c in CATEGORIES:
        cur.execute(
            "INSERT OR IGNORE INTO categories (id, name, dept_id, color) VALUES (?,?,?,?)",
            (c["id"], c["name"], c["dept_id"], c["color"]),
        )
    for w in WARDS:
        cur.execute(
            "INSERT OR IGNORE INTO wards (id, name, population, zone) VALUES (?,?,?,?)",
            (w["id"], w["name"], w["population"], w["zone"]),
        )
    conn.commit()


def generate_complaints(conn, count=120):
    """Generate `count` realistic complaints and their history rows."""
    cur = conn.cursor()
    category_keys = list(COMPLAINT_DESCRIPTIONS.keys())
    officers_short = ["R. Sharma", "A. Verma", "S. Gupta", "P. Singh", "M. Khan"]

    for i in range(count):
        cat_key = category_keys[i % len(category_keys)]
        desc = _pick(COMPLAINT_DESCRIPTIONS[cat_key])
        ward = WARDS[i % len(WARDS)]
        status = _pick(STATUSES)
        priority = _pick(PRIORITIES)
        days_ago = random.randint(0, 89)
        officer = officers_short[i % len(officers_short)]

        complaint_id = f"GRV-{1000 + i}"
        complaint_date = _day_offset(days_ago)

        # Insert the complaint row.
        cur.execute(
            """
            INSERT INTO complaints
                (id, description, lang, category, category_name, dept_id, dept_name,
                 ward, ward_id, location, date, status, priority, repeat_type,
                 reporter, assigned_officer)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'New', ?,?)
            """,
            (
                complaint_id,
                desc["text"],
                desc["lang"],
                cat_key,
                CATEGORY_BY_ID[cat_key]["name"],
                CATEGORY_BY_ID[cat_key]["dept_id"],
                DEPT_BY_ID[CATEGORY_BY_ID[cat_key]["dept_id"]]["name"],
                ward["name"],
                ward["id"],
                f'{ward["name"]}, {ward["zone"]} Zone',
                complaint_date,
                status,
                priority,
                f"Resident #{100 + i}",
                officer,
            ),
        )

        # Build a realistic history timeline for the complaint.
        history = [{"date": complaint_date, "action": "Complaint registered", "by": "System"}]
        if status != "Pending Review":
            history.append({
                "date": _day_offset(max(0, days_ago - 2)),
                "action": "Forwarded to department",
                "by": "Admin Office",
            })
        if status in ("In Progress", "Resolved"):
            history.append({
                "date": _day_offset(max(0, days_ago - 5)),
                "action": "Investigation started",
                "by": officer,
            })
        if status == "Resolved":
            history.append({
                "date": _day_offset(max(0, days_ago - 8)),
                "action": "Marked as resolved",
                "by": "Field Officer",
            })

        for h in history:
            cur.execute(
                """
                INSERT INTO complaint_history (complaint_id, action, performed_by, action_date)
                VALUES (?,?,?,?)
                """,
                (complaint_id, h["action"], h["by"], h["date"]),
            )

    conn.commit()


def run():
    """Main entry point: reset DB, seed reference data, complaints, clusters, actions."""
    print("Resetting database...")
    reset_db()

    conn = get_connection()
    print("Seeding reference data (departments, categories, wards)...")
    seed_reference_data(conn)

    print("Generating 120 sample complaints...")
    generate_complaints(conn)

    print("Detecting repeat complaint clusters...")
    detect_clusters(conn)

    print("Generating preventive actions...")
    generate_preventive_actions(conn)

    conn.close()
    print("Done. Database is ready at backend/grievance.db")


if __name__ == "__main__":
    run()
