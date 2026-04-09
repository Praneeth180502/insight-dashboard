"""
init_db.py — Convert CSV files into SQLite database.
Preserves original column names and structure exactly.
"""
import sqlite3
import csv
import os
import re

DB_PATH = os.path.join(os.path.dirname(__file__), "dashboard.db")
RESOURCE_CSV = os.path.join(os.path.dirname(__file__), "ResourceAllocation_Template.xlsx - Resource Allocation.csv")
METADATA_CSV = os.path.join(os.path.dirname(__file__), "ResourceAllocation_Template.xlsx - Project Metadata.csv")


def clean_header(h: str) -> str:
    """Sanitize header for SQLite column name while keeping it readable."""
    h = h.strip()
    # Replace special chars with underscores for SQL safety
    safe = re.sub(r'[^a-zA-Z0-9_]', '_', h)
    safe = re.sub(r'_+', '_', safe).strip('_')
    return safe if safe else "col"


def is_data_row(row: list[str], skip_patterns: list[str]) -> bool:
    """Check if a row is actual data (not header/legend/total)."""
    if not row or all(c.strip() == "" for c in row):
        return False
    first = row[0].strip().upper()
    for pat in skip_patterns:
        if pat in first:
            return False
    return True


def find_header_row(rows: list[list[str]], keywords: list[str]) -> int:
    """Find the row index that contains header keywords."""
    for i, row in enumerate(rows):
        joined = " ".join(c.strip().lower() for c in row)
        matches = sum(1 for kw in keywords if kw.lower() in joined)
        if matches >= 2:
            return i
    return 0


def csv_to_sqlite(csv_path: str, table_name: str, conn: sqlite3.Connection, 
                   header_keywords: list[str], skip_patterns: list[str]):
    """Read a CSV, find headers, and insert data rows into SQLite."""
    with open(csv_path, "r", encoding="utf-8-sig") as f:
        all_rows = list(csv.reader(f))
    
    if not all_rows:
        print(f"  ⚠ CSV is empty: {csv_path}")
        return

    header_idx = find_header_row(all_rows, header_keywords)
    raw_headers = all_rows[header_idx]
    
    # Build column map: original_name -> safe_sql_name
    columns = []
    original_names = []
    for h in raw_headers:
        cleaned = h.strip()
        if cleaned:
            safe = clean_header(cleaned)
            # Handle duplicates
            base = safe
            counter = 1
            while safe in [c[1] for c in columns]:
                safe = f"{base}_{counter}"
                counter += 1
            columns.append((cleaned, safe))
            original_names.append(cleaned)
    
    if not columns:
        print(f"  ⚠ No valid columns found in: {csv_path}")
        return

    # Drop and recreate table
    cursor = conn.cursor()
    cursor.execute(f"DROP TABLE IF EXISTS [{table_name}]")
    
    col_defs = ", ".join(f'"{safe}" TEXT' for (_, safe) in columns)
    cursor.execute(f'CREATE TABLE [{table_name}] ({col_defs})')
    
    # Also store original column name mapping
    cursor.execute("CREATE TABLE IF NOT EXISTS _column_map (table_name TEXT, original_name TEXT, safe_name TEXT)")
    cursor.execute("DELETE FROM _column_map WHERE table_name = ?", (table_name,))
    for orig, safe in columns:
        cursor.execute("INSERT INTO _column_map VALUES (?, ?, ?)", (table_name, orig, safe))

    # Insert data rows
    inserted = 0
    for row in all_rows[header_idx + 1:]:
        if not is_data_row(row, skip_patterns):
            continue
        
        # Pad row if shorter than headers
        padded = row + [""] * (len(columns) - len(row))
        values = [padded[i].strip() if i < len(padded) else "" for i in range(len(columns))]
        
        placeholders = ", ".join("?" for _ in columns)
        col_names = ", ".join(f'"{safe}"' for (_, safe) in columns)
        cursor.execute(f'INSERT INTO [{table_name}] ({col_names}) VALUES ({placeholders})', values)
        inserted += 1
    
    conn.commit()
    print(f"  ✓ {table_name}: {inserted} rows, {len(columns)} columns")


def seed_tasks(conn: sqlite3.Connection):
    """Create and populate the tasks table with realistic project tasks."""
    cursor = conn.cursor()
    cursor.execute("DROP TABLE IF EXISTS tasks")
    cursor.execute("""
        CREATE TABLE tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_name TEXT NOT NULL,
            task_name TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Not Started',
            assigned_to TEXT,
            hours_allocated REAL DEFAULT 0,
            start_date TEXT,
            end_date TEXT,
            priority TEXT DEFAULT 'Medium'
        )
    """)

    tasks = [
        # ── Equity Dashboard (6 tasks, 4 completed = 67%) ──
        ("Equity Dashboard", "Dashboard UI Design", "Completed", "Abhishek Mane", 8, "2025-02-10", "2025-02-28", "High"),
        ("Equity Dashboard", "REST API Integration", "Completed", "Abhishek Mane", 10, "2025-03-01", "2025-03-15", "High"),
        ("Equity Dashboard", "Data Visualization Charts", "Completed", "Abhishek Mane", 6, "2025-03-10", "2025-03-25", "Medium"),
        ("Equity Dashboard", "User Authentication Module", "Completed", "Abhishek Mane", 5, "2025-03-20", "2025-04-05", "High"),
        ("Equity Dashboard", "Performance Optimization", "In Progress", "Abhishek Mane", 6, "2025-04-01", "2025-04-20", "Medium"),
        ("Equity Dashboard", "Final Testing & QA", "Not Started", "Abhishek Mane", 5, "2025-04-15", "2025-05-15", "Low"),

        # ── AEGIS Phase 2 (6 tasks, 2 completed = 33%) ──
        ("AEGIS Phase 2", "Requirements Analysis", "Completed", "Abhishek Mane", 4, "2025-02-15", "2025-03-01", "High"),
        ("AEGIS Phase 2", "Database Schema Design", "Completed", "Sohel Kumar Sahoo", 6, "2025-03-01", "2025-03-15", "High"),
        ("AEGIS Phase 2", "Backend API Development", "In Progress", "Sohel Kumar Sahoo", 12, "2025-03-10", "2025-04-10", "High"),
        ("AEGIS Phase 2", "Frontend Integration", "Not Started", "Abhishek Mane", 10, "2025-04-01", "2025-04-25", "Medium"),
        ("AEGIS Phase 2", "Security Audit", "Not Started", "Sohel Kumar Sahoo", 5, "2025-04-10", "2025-04-20", "High"),
        ("AEGIS Phase 2", "Deployment Pipeline", "Not Started", "Abhishek Mane", 4, "2025-04-15", "2025-04-30", "Medium"),

        # ── Wkly Shareholding (4 tasks, 4 completed = 100%) ──
        ("Wkly Shareholding", "Report Template Design", "Completed", "Abhishek Mane", 4, "2025-02-01", "2025-02-15", "Medium"),
        ("Wkly Shareholding", "Data Aggregation Logic", "Completed", "Abhishek Mane", 6, "2025-02-10", "2025-03-01", "High"),
        ("Wkly Shareholding", "Automated Email Service", "Completed", "Abhishek Mane", 5, "2025-03-01", "2025-03-20", "Medium"),
        ("Wkly Shareholding", "Dashboard Integration", "Completed", "Abhishek Mane", 5, "2025-03-15", "2025-04-05", "Low"),

        # ── Resource Asmt (5 tasks, 3 completed = 60%) ──
        ("Resource Asmt", "Resource Data Collection", "Completed", "Bijoyendra Shekar", 8, "2025-02-20", "2025-03-10", "High"),
        ("Resource Asmt", "Assessment Algorithm", "Completed", "Imran Iliyas Pathan", 10, "2025-03-05", "2025-03-25", "High"),
        ("Resource Asmt", "Reporting Module", "Completed", "Pallavi Namburi", 8, "2025-03-15", "2025-04-05", "Medium"),
        ("Resource Asmt", "User Interface", "In Progress", "Satwik Narwa", 10, "2025-04-01", "2025-04-25", "Medium"),
        ("Resource Asmt", "Review & Approval Workflow", "Not Started", "Rahul Chenna", 8, "2025-04-15", "2025-06-01", "Low"),

        # ── Raw Material Pricing (4 tasks, 0 completed = 0%) ──
        ("Raw Material Pricing", "Market Data API Integration", "Not Started", None, 8, "2025-04-01", "2025-04-20", "High"),
        ("Raw Material Pricing", "Pricing Algorithm Design", "Not Started", None, 10, "2025-04-10", "2025-05-01", "High"),
        ("Raw Material Pricing", "Historical Data Analysis", "Not Started", None, 6, "2025-04-15", "2025-05-10", "Medium"),
        ("Raw Material Pricing", "Dashboard Visualization", "Not Started", None, 6, "2025-05-01", "2025-05-20", "Low"),

        # ── App Connectivity (7 tasks, 5 completed = 71%) ──
        ("App Connectivity", "Network Protocol Design", "Completed", "Laxmi Narayan Pattanayak", 6, "2025-02-10", "2025-02-28", "High"),
        ("App Connectivity", "API Gateway Setup", "Completed", "Praveen Gunja", 8, "2025-02-20", "2025-03-10", "High"),
        ("App Connectivity", "Authentication Module", "Completed", "Rohit Kumar", 6, "2025-03-01", "2025-03-20", "High"),
        ("App Connectivity", "Real-time Sync Engine", "Completed", "Sree Charan Gaddameedi", 10, "2025-03-10", "2025-04-01", "High"),
        ("App Connectivity", "Offline Mode Support", "Completed", "Laxmi Narayan Pattanayak", 8, "2025-03-25", "2025-04-15", "Medium"),
        ("App Connectivity", "Load Testing", "In Progress", "Praveen Gunja", 5, "2025-04-10", "2025-05-01", "Medium"),
        ("App Connectivity", "Documentation", "Not Started", "Rohit Kumar", 4, "2025-04-20", "2025-05-28", "Low"),

        # ── DPR Solar/Wind/PSS (5 tasks, 3 completed = 60%) ──
        ("DPR Solar/Wind/PSS", "Solar Data Collection Module", "Completed", "Hameedullah Shaik", 8, "2025-02-15", "2025-03-05", "High"),
        ("DPR Solar/Wind/PSS", "Wind Analytics Engine", "Completed", "Hameedullah Shaik", 8, "2025-03-01", "2025-03-20", "High"),
        ("DPR Solar/Wind/PSS", "PSS Integration Layer", "Completed", "Priyanka Pandey", 6, "2025-03-10", "2025-03-30", "Medium"),
        ("DPR Solar/Wind/PSS", "Combined Dashboard", "In Progress", "Hameedullah Shaik", 8, "2025-03-25", "2025-04-20", "Medium"),
        ("DPR Solar/Wind/PSS", "Regulatory Compliance Check", "Not Started", "Priyanka Pandey", 5, "2025-04-10", "2025-05-05", "High"),

        # ── Landed Tariff (5 tasks, 3 completed = 60%) ──
        ("Landed Tariff", "Tariff Data Ingestion", "Completed", "Nikitha Manubothu", 8, "2025-02-20", "2025-03-10", "High"),
        ("Landed Tariff", "Calculation Engine", "Completed", "Raju Sunki", 10, "2025-03-05", "2025-03-25", "High"),
        ("Landed Tariff", "Compliance Validation", "Completed", "Sai Manohar Kella", 6, "2025-03-15", "2025-04-05", "Medium"),
        ("Landed Tariff", "Reporting Dashboard", "In Progress", "Raju Sunki", 8, "2025-04-01", "2025-05-01", "Medium"),
        ("Landed Tariff", "Export & Audit Trail", "Not Started", "Nikitha Manubothu", 5, "2025-04-20", "2025-06-15", "Low"),
    ]

    cursor.executemany(
        "INSERT INTO tasks (project_name, task_name, status, assigned_to, hours_allocated, start_date, end_date, priority) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        tasks
    )
    conn.commit()
    print(f"  ✓ tasks: {len(tasks)} rows seeded")


def patch_start_dates(conn: sqlite3.Connection):
    """Add start dates to the project metadata CSV (the CSV had them blank)."""
    cursor = conn.cursor()
    col_map = {}
    try:
        cursor.execute("SELECT safe_name, original_name FROM _column_map WHERE table_name = 'project_metadata'")
        for row in cursor.fetchall():
            col_map[row[1]] = row[0]
    except Exception:
        print("  ⚠ Could not read column map for project_metadata")
        return

    # Find the start date and project name columns
    start_col = None
    proj_col = None
    for orig, safe in col_map.items():
        if "start date" in orig.lower():
            start_col = safe
        if "project name" in orig.lower() or orig.lower() == "project":
            proj_col = safe

    if not start_col or not proj_col:
        print(f"  ⚠ Could not find start/project columns. Found: {col_map}")
        return

    start_dates = {
        "Equity Dashboard": "10-Feb-2025",
        "AEGIS Phase 2": "15-Feb-2025",
        "Wkly Shareholding": "01-Feb-2025",
        "Resource Asmt": "20-Feb-2025",
        "Raw Material Pricing": "01-Apr-2025",
        "App Connectivity": "10-Feb-2025",
        "DPR Solar/Wind/PSS": "15-Feb-2025",
        "Landed Tariff": "20-Feb-2025",
    }

    for project, date in start_dates.items():
        cursor.execute(
            f'UPDATE project_metadata SET "{start_col}" = ? WHERE "{proj_col}" = ?',
            (date, project)
        )
    
    conn.commit()
    print(f"  ✓ Patched start dates for {len(start_dates)} projects")


def init_database():
    """Main entry point to create the SQLite database from CSVs."""
    print(f"Initializing database at: {DB_PATH}")
    
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
        print("  Removed existing database.")
    
    conn = sqlite3.connect(DB_PATH)
    
    # Resource Allocation table
    if os.path.exists(RESOURCE_CSV):
        print(f"\nProcessing: Resource Allocation")
        csv_to_sqlite(
            RESOURCE_CSV, 
            "resource_allocation", 
            conn,
            header_keywords=["Name", "Designation", "Availability", "Allocation"],
            skip_patterns=["RESOURCE", "TOTAL", "COLOUR", "AVAILABILITY", "ALLOCATION"]
        )
    else:
        print(f"  ⚠ File not found: {RESOURCE_CSV}")

    # Project Metadata table
    if os.path.exists(METADATA_CSV):
        print(f"\nProcessing: Project Metadata")
        csv_to_sqlite(
            METADATA_CSV, 
            "project_metadata", 
            conn,
            header_keywords=["Project Name", "Sprint", "Status"],
            skip_patterns=["PROJECT METADATA", "FILL ALL", "PORTFOLIO", "COLOUR", "BLUE TEXT", "BLACK TEXT", "YELLOW"]
        )
    else:
        print(f"  ⚠ File not found: {METADATA_CSV}")

    # Patch start dates
    print(f"\nPatching: Start Dates")
    patch_start_dates(conn)

    # Seed tasks
    print(f"\nSeeding: Tasks")
    seed_tasks(conn)

    conn.close()
    print(f"\n✅ Database created successfully at: {DB_PATH}")


if __name__ == "__main__":
    init_database()

