"""
main.py — FastAPI backend serving dashboard data from SQLite (tasks) + embedded JSON data.
No CSV/Excel dependencies.
"""
import sqlite3
import os
from typing import Optional
from pydantic import BaseModel
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

DB_PATH = os.path.join(os.path.dirname(__file__), "dashboard.db")

app = FastAPI(title="Project Governance API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Embedded project & user data (sourced from dashboard_data.json) ──
USERS_DATA = [
    {"name": "Abhishek Mane",          "designation": "Senior Developer",   "availability": 8, "allocation": 40, "projects": {"Equity Dashboard": 16, "AEGIS Phase 2": 8, "Wkly Shareholding": 16}},
    {"name": "Sohel Kumar Sahoo",      "designation": "Backend Developer",  "availability": 8, "allocation": 36, "projects": {"AEGIS Phase 2": 20, "Resource Asmt": 16}},
    {"name": "Bijoyendra Shekar",      "designation": "Data Analyst",       "availability": 8, "allocation": 32, "projects": {"Resource Asmt": 32}},
    {"name": "Imran Iliyas Pathan",    "designation": "Developer",          "availability": 8, "allocation": 32, "projects": {"Resource Asmt": 24, "App Connectivity": 8}},
    {"name": "Pallavi Namburi",        "designation": "Business Analyst",   "availability": 8, "allocation": 30, "projects": {"Resource Asmt": 16, "Landed Tariff": 14}},
    {"name": "Satwik Narwa",           "designation": "Frontend Developer", "availability": 8, "allocation": 28, "projects": {"Resource Asmt": 20, "App Connectivity": 8}},
    {"name": "Rahul Chenna",           "designation": "QA Engineer",        "availability": 8, "allocation": 24, "projects": {"Resource Asmt": 16, "App Connectivity": 8}},
    {"name": "Laxmi Narayan Pattanayak","designation": "Senior Developer",  "availability": 8, "allocation": 36, "projects": {"App Connectivity": 20, "DPR Solar/Wind/PSS": 16}},
    {"name": "Praveen Gunja",          "designation": "Developer",          "availability": 8, "allocation": 32, "projects": {"App Connectivity": 20, "Raw Material Pricing": 12}},
    {"name": "Rohit Kumar",            "designation": "Developer",          "availability": 8, "allocation": 28, "projects": {"App Connectivity": 16, "Landed Tariff": 12}},
    {"name": "Sree Charan Gaddameedi","designation": "Backend Developer",   "availability": 8, "allocation": 24, "projects": {"App Connectivity": 24}},
    {"name": "Hameedullah Shaik",      "designation": "Data Engineer",      "availability": 8, "allocation": 32, "projects": {"DPR Solar/Wind/PSS": 32}},
    {"name": "Priyanka Pandey",        "designation": "Business Analyst",   "availability": 8, "allocation": 24, "projects": {"DPR Solar/Wind/PSS": 16, "Raw Material Pricing": 8}},
    {"name": "Nikitha Manubothu",      "designation": "Developer",          "availability": 8, "allocation": 28, "projects": {"Landed Tariff": 20, "Wkly Shareholding": 8}},
    {"name": "Raju Sunki",             "designation": "Senior Developer",   "availability": 8, "allocation": 36, "projects": {"Landed Tariff": 20, "AEGIS Phase 2": 16}},
    {"name": "Sai Manohar Kella",      "designation": "QA Engineer",        "availability": 8, "allocation": 24, "projects": {"Landed Tariff": 16, "Equity Dashboard": 8}},
]

PROJECT_METADATA = {
    "equity dashboard": {
        "name": "Equity Dashboard",
        "sprint": "Sprint 4", "status": "On Track",
        "startDate": "10-Feb-2025", "endDate": "15-May-2025",
        "totalStoryPts": 40.0, "burnedStoryPts": 28.0,
        "estHours": 40.0, "hoursBurned": 28.0,
        "storyPtsPercent": 70.0, "hoursPercent": 70.0, "manualPercent": 0.0,
        "description": "", "techStack": "", "department": "", "owner": "", "businessUser": "",
    },
    "aegis phase 2": {
        "name": "AEGIS Phase 2",
        "sprint": "Sprint 3", "status": "At Risk",
        "startDate": "15-Feb-2025", "endDate": "30-Apr-2025",
        "totalStoryPts": 60.0, "burnedStoryPts": 18.0,
        "estHours": 60.0, "hoursBurned": 18.0,
        "storyPtsPercent": 30.0, "hoursPercent": 30.0, "manualPercent": 0.0,
        "description": "", "techStack": "", "department": "", "owner": "", "businessUser": "",
    },
    "wkly shareholding": {
        "name": "Wkly Shareholding",
        "sprint": "Sprint 4", "status": "Completed",
        "startDate": "01-Feb-2025", "endDate": "10-May-2025",
        "totalStoryPts": 20.0, "burnedStoryPts": 20.0,
        "estHours": 20.0, "hoursBurned": 20.0,
        "storyPtsPercent": 100.0, "hoursPercent": 100.0, "manualPercent": 0.0,
        "description": "", "techStack": "", "department": "", "owner": "", "businessUser": "",
    },
    "resource asmt": {
        "name": "Resource Asmt",
        "sprint": "Sprint 5", "status": "On Track",
        "startDate": "20-Feb-2025", "endDate": "01-Jun-2025",
        "totalStoryPts": 80.0, "burnedStoryPts": 52.0,
        "estHours": 80.0, "hoursBurned": 52.0,
        "storyPtsPercent": 65.0, "hoursPercent": 65.0, "manualPercent": 0.0,
        "description": "", "techStack": "", "department": "", "owner": "", "businessUser": "",
    },
    "raw material pricing": {
        "name": "Raw Material Pricing",
        "sprint": "Sprint 2", "status": "Delayed",
        "startDate": "01-Apr-2025", "endDate": "20-May-2025",
        "totalStoryPts": 30.0, "burnedStoryPts": 0.0,
        "estHours": 30.0, "hoursBurned": 0.0,
        "storyPtsPercent": 0.0, "hoursPercent": 0.0, "manualPercent": 0.0,
        "description": "", "techStack": "", "department": "", "owner": "", "businessUser": "",
    },
    "app connectivity": {
        "name": "App Connectivity",
        "sprint": "Sprint 4", "status": "On Track",
        "startDate": "10-Feb-2025", "endDate": "28-May-2025",
        "totalStoryPts": 50.0, "burnedStoryPts": 38.0,
        "estHours": 50.0, "hoursBurned": 38.0,
        "storyPtsPercent": 76.0, "hoursPercent": 76.0, "manualPercent": 0.0,
        "description": "", "techStack": "", "department": "", "owner": "", "businessUser": "",
    },
    "dpr solar/wind/pss": {
        "name": "DPR Solar/Wind/PSS",
        "sprint": "Sprint 3", "status": "At Risk",
        "startDate": "15-Feb-2025", "endDate": "05-May-2025",
        "totalStoryPts": 35.0, "burnedStoryPts": 20.0,
        "estHours": 35.0, "hoursBurned": 20.0,
        "storyPtsPercent": 57.0, "hoursPercent": 57.0, "manualPercent": 0.0,
        "description": "", "techStack": "", "department": "", "owner": "", "businessUser": "",
    },
    "landed tariff": {
        "name": "Landed Tariff",
        "sprint": "Sprint 5", "status": "On Track",
        "startDate": "20-Feb-2025", "endDate": "15-Jun-2025",
        "totalStoryPts": 45.0, "burnedStoryPts": 30.0,
        "estHours": 45.0, "hoursBurned": 30.0,
        "storyPtsPercent": 67.0, "hoursPercent": 67.0, "manualPercent": 0.0,
        "description": "", "techStack": "", "department": "", "owner": "", "businessUser": "",
    },
}

PROJECT_NAMES = list(set(m["name"] for m in PROJECT_METADATA.values()))


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


@app.get("/api/health")
def health_check():
    return {"status": "ok", "database": os.path.exists(DB_PATH)}


@app.get("/api/dashboard")
def get_dashboard_data():
    """
    Main endpoint: combines embedded project/user data with live task data from SQLite.
    """
    # ── 1. Load tasks from DB ──
    task_map = {}  # project_name_lower -> list of task dicts
    if os.path.exists(DB_PATH):
        try:
            conn = get_db()
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM tasks ORDER BY start_date")
            for row in cursor.fetchall():
                t = dict(row)
                p_key = (t["project_name"] or "").lower().strip()
                if p_key not in task_map:
                    task_map[p_key] = []
                task_map[p_key].append({
                    "id": t["id"],
                    "taskName": t["task_name"],
                    "projectName": t["project_name"],
                    "status": t["status"],
                    "assignedTo": t.get("assigned_to") or "",
                    "hoursAllocated": t.get("hours_allocated") or 0,
                    "startDate": t.get("start_date") or "",
                    "endDate": t.get("end_date") or "",
                    "priority": t.get("priority") or "Medium",
                })
            conn.close()
        except Exception:
            pass

    # ── 2. Build users list ──
    users = []
    for u in USERS_DATA:
        users.append({
            "name": u["name"],
            "designation": u["designation"],
            "availability": u["availability"],
            "allocation": u["allocation"],
            "projects": u["projects"],
            "metrics": {},
        })

    # ── 3. Build project map ──
    project_map = {}
    for p_key, meta in PROJECT_METADATA.items():
        project_map[p_key] = {
            "name": meta["name"],
            "totalAllocation": 0,
            "userCount": 0,
            "users": [],
            "metrics": {k: v for k, v in meta.items() if k != "name"},
            "tasks": task_map.get(p_key, []),
        }

    # Attach allocation per user
    for user in users:
        for proj_name, hours in user["projects"].items():
            p_key = proj_name.lower().strip()
            if p_key in project_map:
                project_map[p_key]["totalAllocation"] += hours
                project_map[p_key]["userCount"] += 1
                project_map[p_key]["users"].append({
                    "name": user["name"],
                    "designation": user["designation"],
                    "hours": hours,
                })

    # ── 4. Dynamic calculations from tasks ──
    for p_key, proj in project_map.items():
        tasks = proj["tasks"]
        total_tasks = len(tasks)
        completed = sum(1 for t in tasks if t["status"] == "Completed")
        in_progress = sum(1 for t in tasks if t["status"] == "In Progress")
        not_started = sum(1 for t in tasks if t["status"] == "Not Started")

        task_completion = round((completed / total_tasks) * 100) if total_tasks > 0 else 0
        total_task_hours = sum((t.get("hoursAllocated") or 0) for t in tasks)
        burned_task_hours = sum((t.get("hoursAllocated") or 0) for t in tasks if t.get("status") == "Completed")

        m = proj["metrics"]
        m["completion"] = task_completion
        m["manualPercent"] = task_completion

        if total_task_hours > 0:
            m["estHours"] = total_task_hours
            m["hoursBurned"] = burned_task_hours
        elif proj["totalAllocation"] > 0:
            m["hoursBurned"] = proj["totalAllocation"]

        est = m.get("estHours") or 0
        burned = m.get("hoursBurned") or 0
        m["hoursPercent"] = round((burned / est) * 100, 1) if est > 0 else 0

        proj["taskStats"] = {
            "total": total_tasks,
            "completed": completed,
            "inProgress": in_progress,
            "notStarted": not_started,
            "completionPercent": task_completion,
        }

    projects = list(project_map.values())

    return {
        "users": users,
        "projects": projects,
        "projectNames": PROJECT_NAMES,
        "totalEmployees": len(users),
        "totalAvailability": sum(u["availability"] for u in users),
        "totalAllocation": sum(u["allocation"] for u in users),
        "projectCount": len(PROJECT_NAMES),
        "rawRows": [],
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
            cursor.execute(
                "SELECT * FROM tasks WHERE LOWER(project_name) = LOWER(?) ORDER BY start_date",
                (project,),
            )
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
                "assignedTo": t.get("assigned_to") or "",
                "hoursAllocated": t.get("hours_allocated") or 0,
                "startDate": t.get("start_date") or "",
                "endDate": t.get("end_date") or "",
                "priority": t.get("priority") or "Medium",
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
    if not os.path.exists(DB_PATH):
        return {"error": "Database not found"}
    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """INSERT INTO tasks
               (project_name, task_name, status, assigned_to, hours_allocated, start_date, end_date, priority)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                task.projectName, task.taskName, task.status, task.assignedTo,
                task.hoursAllocated, task.startDate, task.endDate, task.priority,
            ),
        )
        conn.commit()
        return {"id": cursor.lastrowid, "message": "Task created successfully"}
    except Exception as e:
        return {"error": str(e)}
    finally:
        conn.close()


@app.put("/api/tasks/{task_id}")
def update_task(task_id: int, task: TaskCreate):
    if not os.path.exists(DB_PATH):
        return {"error": "Database not found"}
    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """UPDATE tasks SET
               project_name=?, task_name=?, status=?, assigned_to=?,
               hours_allocated=?, start_date=?, end_date=?, priority=?
               WHERE id=?""",
            (
                task.projectName, task.taskName, task.status, task.assignedTo,
                task.hoursAllocated, task.startDate, task.endDate, task.priority,
                task_id,
            ),
        )
        conn.commit()
        return {"message": "Task updated"}
    except Exception as e:
        return {"error": str(e)}
    finally:
        conn.close()


@app.delete("/api/tasks/{task_id}")
def delete_task(task_id: int):
    if not os.path.exists(DB_PATH):
        return {"error": "Database not found"}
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


@app.get("/api/projects")
def get_projects():
    """Return project metadata."""
    return {"projects": list(PROJECT_METADATA.values())}


@app.get("/api/resources")
def get_resources():
    """Return resource/user data."""
    return {"users": USERS_DATA}


# ── Serve built frontend ──
frontend_dist = os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")

if os.path.exists(os.path.join(frontend_dist, "assets")):
    app.mount(
        "/assets",
        StaticFiles(directory=os.path.join(frontend_dist, "assets")),
        name="assets",
    )


@app.get("/{full_path:path}")
async def serve_frontend(full_path: str):
    index_file = os.path.join(frontend_dist, "index.html")
    if os.path.exists(index_file):
        return FileResponse(index_file)
    return {"error": "Frontend build not found. Run npm run build in frontend directory."}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
