"""
init_db.py — Unified database initialization.
Creates a single 'projects_tracker' table mapping exactly to the Excel schema.
"""
import pandas as pd
import sqlite3
import os
import re

DB_PATH = os.path.join(os.path.dirname(__file__), "dashboard.db")
TRACKER_EXCEL = os.path.join(os.path.dirname(__file__), "Project Tracker V3.xlsx")

def clean_header(h: str) -> str:
    """Sanitize header for SQLite column name."""
    h = str(h).strip()
    # Handle NaN or empty headers
    if h.lower() == "nan" or not h: return "col"
    safe = re.sub(r'[^a-zA-Z0-9_]', '_', h)
    safe = re.sub(r'_+', '_', safe).strip('_')
    return safe if safe else "col"

def init_database():
    """Main entry point: Generates a unified schema from the Excel tracker."""
    print(f"Initializing database from: {TRACKER_EXCEL}")
    
    if not os.path.exists(TRACKER_EXCEL):
        print(f"  ❌ File not found: {TRACKER_EXCEL}")
        return

    if os.path.exists(DB_PATH):
        try:
            os.remove(DB_PATH)
            print("  Deleted existing .db file.")
        except PermissionError:
            print("  ⚠ Database file is locked. Please close any apps using it.")
            return
    
    conn = sqlite3.connect(DB_PATH)
    
    # 1. Read Excel
    print(f"  Reading: {os.path.basename(TRACKER_EXCEL)}")
    df = pd.read_excel(TRACKER_EXCEL)
    
    # Standardize column headers
    original_headers = df.columns.tolist()
    safe_headers = [clean_header(h) for h in original_headers]
    df.columns = safe_headers
    
    # 2. Create Unified Table
    print(f"  Creating table: projects_tracker ({len(df)} rows)")
    df.to_sql("projects_tracker", conn, if_exists="replace", index=False)
    
    # 3. Store the Column Mapping
    cursor = conn.cursor()
    cursor.execute("CREATE TABLE _column_map (table_name TEXT, original_name TEXT, safe_name TEXT)")
    for orig, safe in zip(original_headers, safe_headers):
        cursor.execute("INSERT INTO _column_map VALUES (?, ?, ?)", ("projects_tracker", str(orig), safe))
    
    conn.commit()
    conn.close()
    print(f"\n✅ RECREATED DATABASE SUCCESSFULY.")
    print(f"   Single-table schema 'projects_tracker' contains {len(safe_headers)} columns.")

if __name__ == "__main__":
    init_database()
