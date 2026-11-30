"""
database.py
===========
This file is responsible for everything related to the SQLite database.

It does three things:
1.  Creates a connection to the SQLite database file (grievance.db).
2.  Defines the table structure (schema) for complaints, clusters,
    preventive actions, and complaint history.
3.  Provides small helper functions that the rest of the backend uses
    to read and write rows in the database.

The database file is created automatically the first time the server runs.
You do NOT need to install SQLite separately — it is built into Python.
"""

import sqlite3
import os

# Path to the database file. It lives inside the backend folder.
DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "grievance.db")


def get_connection():
    """Open and return a new connection to the SQLite database.

    Each call creates a fresh connection so the connection is never
    shared between different requests (which would be unsafe).
    row_factory is set so rows behave like dictionaries.
    """
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # lets us do row["column_name"]
    conn.execute("PRAGMA foreign_keys = ON")  # enforce FK constraints
    return conn


def init_db():
    """Create all tables if they do not already exist.

    Safe to call every time the server starts — existing tables and
    data are left untouched.
    """
    conn = get_connection()
    cur = conn.cursor()

    # --- Complaints -------------------------------------------------
    # One row per citizen complaint received by the municipality.
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS complaints (
            id              TEXT PRIMARY KEY,          -- e.g. GRV-1000
            description     TEXT NOT NULL,
            lang            TEXT DEFAULT 'en',         -- hi / hinglish / en
            category        TEXT NOT NULL,             -- water, roads, ...
            category_name   TEXT NOT NULL,
            dept_id         TEXT NOT NULL,
            dept_name       TEXT NOT NULL,
            ward            TEXT NOT NULL,             -- e.g. Ward 12
            ward_id         TEXT NOT NULL,             -- e.g. w12
            location        TEXT NOT NULL,             -- "Ward 12, South Zone"
            date            TEXT NOT NULL,             -- YYYY-MM-DD
            status          TEXT NOT NULL,
            priority        TEXT NOT NULL,
            repeat_type     TEXT NOT NULL DEFAULT 'New',  -- New / Repeat / Duplicate
            cluster_id      TEXT,                      -- set by the analysis engine
            reporter        TEXT,
            assigned_officer TEXT,
            created_at      TEXT DEFAULT (datetime('now'))
        )
        """
    )

    # --- Complaint clusters ----------------------------------------
    # A group of complaints that are about the same underlying problem.
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS complaint_clusters (
            id              TEXT PRIMARY KEY,          -- e.g. C1
            category        TEXT NOT NULL,
            category_name   TEXT NOT NULL,
            dept_id         TEXT NOT NULL,
            dept_name       TEXT NOT NULL,
            ward            TEXT NOT NULL,
            ward_id         TEXT NOT NULL,
            location        TEXT NOT NULL,
            cluster_type    TEXT NOT NULL,             -- Repeat / Duplicate
            sample_description TEXT NOT NULL,
            first_reported  TEXT NOT NULL,
            last_reported   TEXT NOT NULL,
            complaint_count INTEGER NOT NULL DEFAULT 0,
            severity        TEXT NOT NULL,
            frequency       TEXT NOT NULL,
            frequency_per_month REAL NOT NULL DEFAULT 0
        )
        """
    )

    # --- Preventive actions ----------------------------------------
    # Recommended actions that an administrative officer can approve,
    # reject, assign, or mark complete.
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS preventive_actions (
            id              TEXT PRIMARY KEY,          -- e.g. ACT-2000
            cluster_id      TEXT,
            action          TEXT NOT NULL,
            reason          TEXT NOT NULL,
            impact          TEXT NOT NULL,
            dept            TEXT NOT NULL,
            officer         TEXT,
            officer_role    TEXT,
            priority        TEXT NOT NULL,
            due_date        TEXT,
            status          TEXT NOT NULL DEFAULT 'Pending Review',
            created_at      TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (cluster_id) REFERENCES complaint_clusters(id)
        )
        """
    )

    # --- Action notes ----------------------------------------------
    # Free-text notes that officers attach to a preventive action.
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS action_notes (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            action_id       TEXT NOT NULL,
            text            TEXT NOT NULL,
            author          TEXT NOT NULL,
            created_at      TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (action_id) REFERENCES preventive_actions(id) ON DELETE CASCADE
        )
        """
    )

    # --- Action history --------------------------------------------
    # Audit trail of every status change / assignment on an action.
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS action_history (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            action_id       TEXT NOT NULL,
            action_text     TEXT NOT NULL,
            performed_by    TEXT NOT NULL,
            performed_at    TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (action_id) REFERENCES preventive_actions(id) ON DELETE CASCADE
        )
        """
    )

    # --- Complaint history -----------------------------------------
    # Timeline of what happened to each complaint.
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS complaint_history (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            complaint_id    TEXT NOT NULL,
            action          TEXT NOT NULL,
            performed_by    TEXT NOT NULL,
            action_date     TEXT NOT NULL,
            FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
        )
        """
    )

    # --- Reference data: departments, categories, wards -------------
    # Small lookup tables so the dashboard dropdowns stay consistent.
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS departments (
            id   TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            short TEXT NOT NULL
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS categories (
            id   TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            dept_id TEXT NOT NULL,
            color TEXT NOT NULL,
            FOREIGN KEY (dept_id) REFERENCES departments(id)
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS wards (
            id   TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            population INTEGER NOT NULL,
            zone TEXT NOT NULL
        )
        """
    )

    conn.commit()
    conn.close()


def reset_db():
    """Delete the database file and recreate all tables from scratch.

    Used by the seed script so the sample data always starts clean.
    """
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
    init_db()
