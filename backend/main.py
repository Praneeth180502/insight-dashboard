"""
main.py — FastAPI backend serving dashboard data from a single-table 'projects_tracker' schema.
Dynamically derives metrics, tasks, and team allocation from the unified source.
"""
import sqlite3
import os
import re
from typing import Optional, List
from pydantic import BaseModel
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

DB_PATH = os.path.join(os.path.dirname(__file__), "dashboard.db")

app = FastAPI(title="Project Governance API - Unified Source")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def extract_names(text: str) -> List[str]:
    """Extract member names from Cognitbotz_Team column."""
    if not text: return []
    names = []
    lines = str(text).split('\n')
    for line in lines:
        line = line.strip()
        if not line: continue
        if ':' in line:
            name = line.split(':', 1)[1].strip()
            if name and not any(x in name.lower() for x in ['needs to be', 'discuss', 'tbd']):
                names.append(name)
        elif not any(x in line.lower() for x in ['it:', 'bu:', 'ai engineer', 'frontend', 'backend', 'fullstack']):
            if len(line.split()) >= 1:
                names.append(line)

    return list(set(names))

def parse_tasks_from_col(content: str, status: str, project_name: str) -> List[dict]:
    """Split multi-line text into task objects."""
    if not content or str(content).lower() == "nan": return []
    tasks = []
    # Split by newline or numbered list patterns
    raw_tasks = re.split(r'\n|\d+[\.\)]\s*', str(content))
    for i, t in enumerate(raw_tasks):
        name = t.strip()
        if not name: continue
        
        # Extract ETA
        end_date = ""
        eta_match = re.search(r'\(ETA:\s*([^\)]+)\)', name, re.IGNORECASE)
        if eta_match:
            end_date = eta_match.group(1).strip()
            
        tasks.append({
            "id": i + 1, # Pseudo-ID
            "taskName": name,
            "projectName": project_name,
            "status": status,
            "assignedTo": "", # Will be filled from team
            "hoursAllocated": 0,
            "startDate": "",
            "endDate": end_date,
            "priority": "Medium"
        })
    return tasks

@app.get("/api/dashboard")
def get_dashboard_data():
    if not os.path.exists(DB_PATH):
        return {"error": "Database not found"}

    conn = get_db()
    cursor = conn.cursor()
    
    try:
        cursor.execute("SELECT * FROM projects_tracker")
        rows = [dict(r) for r in cursor.fetchall()]
    except Exception as e:
        return {"error": f"Schema mismatch: {str(e)}"}

    all_users_map = {} # name -> user_obj
    projects = []
    project_names = []

    for row in rows:
        p_name = str(row.get("Project") or "").strip()
        if not p_name or p_name.lower() == "nan" or "total" in p_name.lower():
            continue
        
        project_names.append(p_name)
        
        # 1. Team Allocation
        team_str = row.get("Cognitbotz_Team") or ""
        members = extract_names(team_str)
        
        # 2. Tasks
        completed = parse_tasks_from_col(row.get("Completed_Tasks") or "", "Completed", p_name)
        ongoing = parse_tasks_from_col(row.get("Ongoing_Tasks") or "", "In Progress", p_name)
        upcoming = parse_tasks_from_col(row.get("Upcoming_Tasks") or "", "Not Started", p_name)
        
        all_tasks = completed + ongoing + upcoming
        for t in all_tasks:
            t["assignedTo"] = ", ".join(members)

        # 3. Calculate Metrics
        total_tasks = len(all_tasks)
        comp_count = len(completed)
        prog_percent = round((comp_count / total_tasks) * 100) if total_tasks > 0 else 0
        
        # Derived hours for the Pie Chart component
        est_hours = total_tasks * 8
        burned_hours = comp_count * 8
        
        # 4. Update Global Users View
        for m in members:
            if m not in all_users_map:
                all_users_map[m] = {
                    "name": m,
                    "designation": "Team Member",
                    "availability": 8,
                    "allocation": 0,
                    "projects": {},
                    "metrics": {}
                }
            all_users_map[m]["projects"][p_name] = 1.0 # Placeholder hours
            all_users_map[m]["allocation"] += 1.0

        projects.append({
            "name": p_name,
            "totalAllocation": len(members), # Use count as proxy for allocation
            "userCount": len(members),
            "users": [{"name": m, "designation": "Team Member", "hours": 1.0} for m in members],
            "metrics": {
                "status": "On Track" if prog_percent > 0 or not ongoing else "In Progress",
                "manualPercent": prog_percent,
                "estHours": est_hours,
                "hoursBurned": burned_hours,
                "description": str(row.get("Risk_Blockers") or "").strip(),
                "owner": members[0] if members else "TBD",
                "techStack": "Digital",
                "startDate": "",
                "endDate": ""
            },
            "tasks": all_tasks,
            "taskStats": {
                "total": total_tasks,
                "completed": comp_count,
                "inProgress": len(ongoing),
                "notStarted": len(upcoming),
                "completionPercent": prog_percent
            }
        })

    conn.close()
    
    users = list(all_users_map.values())
    return {
        "users": users,
        "projects": projects,
        "projectNames": project_names,
        "totalEmployees": len(users),
        "totalAvailability": sum(u["availability"] for u in users),
        "totalAllocation": sum(u["allocation"] for u in users),
        "projectCount": len(project_names)
    }

@app.get("/api/tasks")
def get_tasks(project: str = None):
    data = get_dashboard_data()
    if "error" in data: return data
    
    all_tasks = []
    for p in data["projects"]:
        if not project or p["name"].lower() == project.lower():
            all_tasks.extend(p["tasks"])
    return {"tasks": all_tasks}

# Static file serving for unified deployment
frontend_dist = os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")
if os.path.exists(os.path.join(frontend_dist, "assets")):
    app.mount("/assets", StaticFiles(directory=os.path.join(frontend_dist, "assets")), name="assets")

@app.get("/{full_path:path}")
async def serve_frontend(full_path: str):
    index_file = os.path.join(frontend_dist, "index.html")
    if os.path.exists(index_file):
        return FileResponse(index_file)
    return {"error": "Frontend build not found."}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
