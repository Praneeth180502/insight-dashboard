"""
main.py — FastAPI backend that reads from SQLite and serves dashboard data.
"""
import sqlite3
import os
import re
from typing import Optional
from pydantic import BaseModel
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

DB_PATH = os.path.join(os.path.dirname(__file__), "dashboard.db")

app = FastAPI(title="Project Governance API")

# Allow frontend dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def get_column_map(conn, table_name: str) -> dict:
    """Get mapping of safe_name -> original_name for a table."""
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT safe_name, original_name FROM _column_map WHERE table_name = ?", (table_name,))
        return {row["safe_name"]: row["original_name"] for row in cursor.fetchall()}
    except Exception:
        return {}


def parse_number(val: str) -> float:
    """Safely parse a string to number, return 0 if not a number."""
    if not val or val.strip() == "":
        return 0
    try:
        return float(val)
    except ValueError:
        return 0


def parse_percent(val: str) -> float:
    """Parse a percentage string like '65%' or '0.65' to a 0-100 number."""
    if not val or val.strip() == "":
        return 0
    s = val.replace("%", "").strip()
    try:
        n = float(s)
        # If decimal form (0.65), convert to percentage
        if 0 < n < 1 and "%" not in val:
            return round(n * 100)
        return n
    except ValueError:
        return 0


def is_invalid_project_name(name: str) -> bool:
    """Check if a project name should be excluded."""
    if not name:
        return True
    lower = name.lower().strip()
    invalid_patterns = [
        "total", "portfolio average", "colour legend",
        "blue text", "black text", "user must fill",
        "burnt hrs", "burned hrs", "story pts",
        "end date", "start date"
    ]
    for pat in invalid_patterns:
        if pat in lower:
            return True
    if lower == "#" or re.match(r"^\d+$", lower):
        return True
    return False


@app.get("/api/health")
def health_check():
    return {"status": "ok", "database": os.path.exists(DB_PATH)}


@app.get("/api/dashboard")
def get_dashboard_data():
    """
    Main endpoint: reads both tables from SQLite and returns
    fully structured dashboard data matching the frontend DashboardData interface.
    """
    if not os.path.exists(DB_PATH):
        return {"error": "Database not found. Run init_db.py first."}

    conn = get_db()

    # ── 1. Read Resource Allocation ──
    resource_col_map = get_column_map(conn, "resource_allocation")
    cursor = conn.cursor()
    
    try:
        cursor.execute("SELECT * FROM resource_allocation")
        resource_rows = cursor.fetchall()
    except Exception:
        resource_rows = []

    # Find column safe names by matching original names
    def find_safe_col(original_pattern: str) -> str | None:
        for safe, orig in resource_col_map.items():
            if re.search(original_pattern, orig, re.IGNORECASE):
                return safe
        return None

    name_col = find_safe_col(r"^name$|resource name")
    desig_col = find_safe_col(r"designation|role|title")
    avail_col = find_safe_col(r"availability")
    alloc_col = find_safe_col(r"allocation")
    hash_col = find_safe_col(r"^#$|^_$")  # The '#' column

    # Identify project columns (everything that's not a core column)
    core_cols = {name_col, desig_col, avail_col, alloc_col, hash_col}
    project_columns = []
    for safe, orig in resource_col_map.items():
        if safe not in core_cols and not is_invalid_project_name(orig):
            project_columns.append((safe, orig))

    # Build users list
    users = []
    for row in resource_rows:
        row_dict = dict(row)
        name = row_dict.get(name_col, "").strip() if name_col else ""
        if not name or is_invalid_project_name(name):
            continue

        projects = {}
        for safe_col, orig_name in project_columns:
            val = parse_number(row_dict.get(safe_col, ""))
            if val > 0:
                projects[orig_name] = val

        users.append({
            "name": name,
            "designation": row_dict.get(desig_col, "").strip() if desig_col else "Employee",
            "availability": parse_number(row_dict.get(avail_col, "")) if avail_col else 8,
            "allocation": parse_number(row_dict.get(alloc_col, "")) if alloc_col else 0,
            "projects": projects,
            "metrics": {}
        })

    # ── 2. Read Project Metadata ──
    meta_col_map = get_column_map(conn, "project_metadata")

    def find_meta_col(pattern: str) -> str | None:
        for safe, orig in meta_col_map.items():
            if re.search(pattern, orig, re.IGNORECASE):
                return safe
        return None

    proj_name_col = find_meta_col(r"project name|^project$")
    sprint_col = find_meta_col(r"sprint")
    end_date_col = find_meta_col(r"end date")
    start_date_col = find_meta_col(r"start date")
    total_pts_col = find_meta_col(r"total story pts")
    burned_pts_col = find_meta_col(r"burned story pts")
    story_pct_col = find_meta_col(r"story pts %")
    est_hours_col = find_meta_col(r"est\.|est |planned|total hrs")
    hours_burned_col = find_meta_col(r"hours burned|burned hrs|burnt hrs|actual hrs")
    hours_pct_col = find_meta_col(r"hours %|hr %")
    manual_pct_col = find_meta_col(r"manual %|manual|self.report")
    status_col = find_meta_col(r"status|health")

    try:
        cursor.execute("SELECT * FROM project_metadata")
        meta_rows = cursor.fetchall()
    except Exception:
        meta_rows = []

    # Build project metadata map
    project_metrics_map = {}
    for row in meta_rows:
        row_dict = dict(row)
        p_name = row_dict.get(proj_name_col, "").strip() if proj_name_col else ""
        if not p_name or is_invalid_project_name(p_name):
            continue

        metrics = {
            "sprint": row_dict.get(sprint_col, "").strip() if sprint_col else "",
            "status": row_dict.get(status_col, "").strip() if status_col else "",
            "description": "",
            "techStack": "",
            "department": "",
            "owner": "",
            "businessUser": "",
            "startDate": row_dict.get(start_date_col, "").strip() if start_date_col else "",
            "endDate": row_dict.get(end_date_col, "").strip() if end_date_col else "",
            "totalStoryPts": parse_number(row_dict.get(total_pts_col, "")) if total_pts_col else 0,
            "burnedStoryPts": parse_number(row_dict.get(burned_pts_col, "")) if burned_pts_col else 0,
            "estHours": parse_number(row_dict.get(est_hours_col, "")) if est_hours_col else 0,
            "hoursBurned": parse_number(row_dict.get(hours_burned_col, "")) if hours_burned_col else 0,
            "storyPtsPercent": parse_percent(row_dict.get(story_pct_col, "")) if story_pct_col else 0,
            "hoursPercent": parse_percent(row_dict.get(hours_pct_col, "")) if hours_pct_col else 0,
            "manualPercent": parse_percent(row_dict.get(manual_pct_col, "")) if manual_pct_col else 0,
        }
        project_metrics_map[p_name.lower()] = {"name": p_name, "metrics": metrics}

    # ── 3. Read Tasks ──
    task_map = {}  # project_name_lower -> list of task dicts
    try:
        cursor.execute("SELECT * FROM tasks ORDER BY start_date")
        for row in cursor.fetchall():
            t = dict(row)
            p_key = t["project_name"].lower().strip()
            if p_key not in task_map:
                task_map[p_key] = []
            task_map[p_key].append({
                "id": t["id"],
                "taskName": t["task_name"],
                "projectName": t["project_name"],
                "status": t["status"],
                "assignedTo": t["assigned_to"] or "",
                "hoursAllocated": t["hours_allocated"] or 0,
                "startDate": t["start_date"] or "",
                "endDate": t["end_date"] or "",
                "priority": t["priority"] or "Medium",
            })
    except Exception:
        pass

    # ── 4. Assemble project summaries ──
    project_names_set = set()
    for _, orig in project_columns:
        project_names_set.add(orig)
    for key in project_metrics_map:
        project_names_set.add(project_metrics_map[key]["name"])

    # Build project summaries with user allocations
    project_map = {}
    for p_name in project_names_set:
        p_key = p_name.lower().strip()
        meta = project_metrics_map.get(p_key, {})
        project_map[p_key] = {
            "name": p_name,
            "totalAllocation": 0,
            "userCount": 0,
            "users": [],
            "metrics": meta.get("metrics", {}),
            "tasks": task_map.get(p_key, [])
        }

    for user in users:
        for proj_name, hours in user["projects"].items():
            p_key = proj_name.lower().strip()
            if p_key in project_map:
                project_map[p_key]["totalAllocation"] += hours
                project_map[p_key]["userCount"] += 1
                project_map[p_key]["users"].append({
                    "name": user["name"],
                    "designation": user["designation"],
                    "hours": hours
                })

    # ── 5. Dynamic calculations ──
    for p_key, proj in project_map.items():
        tasks = proj.get("tasks", [])
        total_tasks = len(tasks)
        completed_tasks = sum(1 for t in tasks if t["status"] == "Completed")
        in_progress_tasks = sum(1 for t in tasks if t["status"] == "In Progress")
        not_started_tasks = sum(1 for t in tasks if t["status"] == "Not Started")

        # Task-based completion %
        task_completion = round((completed_tasks / total_tasks) * 100) if total_tasks > 0 else 0

        # Dynamic hours: sum of hours from tasks
        total_task_hours = sum(t.get("hoursAllocated", 0) or 0 for t in tasks)
        dynamic_hours_burned = sum(t.get("hoursAllocated", 0) or 0 for t in tasks if t.get("status") == "Completed")

        # Update metrics
        if proj["metrics"]:
            proj["metrics"]["manualPercent"] = task_completion
            proj["metrics"]["completion"] = task_completion
            
            # Use task-based hours if tasks exist, else fallback to allocation
            if total_task_hours > 0:
                proj["metrics"]["estHours"] = total_task_hours
                proj["metrics"]["hoursBurned"] = dynamic_hours_burned
            elif proj["totalAllocation"] > 0:
                proj["metrics"]["hoursBurned"] = proj["totalAllocation"]

            est = proj["metrics"].get("estHours", 0) or 0
            burned = proj["metrics"].get("hoursBurned", 0) or 0
            proj["metrics"]["hoursPercent"] = round((burned / est) * 100, 1) if est > 0 else 0

        # Add task summary stats
        proj["taskStats"] = {
            "total": total_tasks,
            "completed": completed_tasks,
            "inProgress": in_progress_tasks,
            "notStarted": not_started_tasks,
            "completionPercent": task_completion
        }

    project_names = list(project_names_set)
    projects = list(project_map.values())

    conn.close()

    return {
        "users": users,
        "projects": projects,
        "projectNames": project_names,
        "totalEmployees": len(users),
        "totalAvailability": sum(u["availability"] for u in users),
        "totalAllocation": sum(u["allocation"] for u in users),
        "projectCount": len(project_names),
        "rawRows": []
    }


@app.get("/api/tasks")
def get_tasks(project: str = None):
    """Return tasks, optionally filtered by project name."""
    if not os.path.exists(DB_PATH):
        return {"error": "Database not found"}
    conn = get_db()
    cursor = conn.cursor()
    try:
        if project:
            cursor.execute("SELECT * FROM tasks WHERE LOWER(project_name) = LOWER(?) ORDER BY start_date", (project,))
        else:
            cursor.execute("SELECT * FROM tasks ORDER BY project_name, start_date")
        rows = []
        for row in cursor.fetchall():
            t = dict(row)
            rows.append({
                "id": t["id"],
                "taskName": t["task_name"],
                "projectName": t["project_name"],
                "status": t["status"],
                "assignedTo": t["assigned_to"] or "",
                "hoursAllocated": t["hours_allocated"] or 0,
                "startDate": t["start_date"] or "",
                "endDate": t["end_date"] or "",
                "priority": t["priority"] or "Medium",
            })
    except Exception as e:
        return {"error": str(e)}
    finally:
        conn.close()
    return {"tasks": rows}


class TaskCreate(BaseModel):
    taskName: str
    projectName: Optional[str] = ""
    assignedTo: Optional[str] = ""
    hoursAllocated: Optional[float] = 0
    status: Optional[str] = "Not Started"
    startDate: Optional[str] = ""
    endDate: Optional[str] = ""
    priority: Optional[str] = "Medium"

@app.post("/api/tasks")
def create_task(task: TaskCreate):
    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute('''
            INSERT INTO tasks (
                project_name, task_name, status, assigned_to, hours_allocated, start_date, end_date, priority
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            task.projectName, task.taskName, task.status, task.assignedTo,
            task.hoursAllocated, task.startDate, task.endDate, task.priority
        ))
        conn.commit()
        return {"id": cursor.lastrowid, "message": "Task created successfully"}
    except Exception as e:
        return {"error": str(e)}
    finally:
        conn.close()

@app.delete("/api/tasks/{task_id}")
def delete_task(task_id: int):
    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
        conn.commit()
        return {"message": "Task deleted"}
    except Exception as e:
        return {"error": str(e)}
    finally:
        conn.close()


@app.get("/api/resources")
def get_resources():
    """Return raw resource allocation table data."""
    if not os.path.exists(DB_PATH):
        return {"error": "Database not found"}
    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT * FROM resource_allocation")
        rows = [dict(row) for row in cursor.fetchall()]
        col_map = get_column_map(conn, "resource_allocation")
    except Exception as e:
        return {"error": str(e)}
    finally:
        conn.close()
    return {"rows": rows, "columns": col_map}


@app.get("/api/projects")
def get_projects():
    """Return raw project metadata table data."""
    if not os.path.exists(DB_PATH):
        return {"error": "Database not found"}
    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT * FROM project_metadata")
        rows = [dict(row) for row in cursor.fetchall()]
        col_map = get_column_map(conn, "project_metadata")
    except Exception as e:
        return {"error": str(e)}
    finally:
        conn.close()
    return {"rows": rows, "columns": col_map}


frontend_dist = os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")

if os.path.exists(os.path.join(frontend_dist, "assets")):
    app.mount("/assets", StaticFiles(directory=os.path.join(frontend_dist, "assets")), name="assets")

@app.get("/{full_path:path}")
async def serve_frontend(full_path: str):
    index_file = os.path.join(frontend_dist, "index.html")
    if os.path.exists(index_file):
        return FileResponse(index_file)
    return {"error": "Frontend build not found. Run npm run build in frontend directory."}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

