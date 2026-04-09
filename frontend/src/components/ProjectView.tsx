import { CheckCircle2, Flag, CalendarDays, Hash, BarChart4, Users, Plus, X, Globe, FileText, Building, UserCheck, Briefcase, Check, Pencil, Clock, Zap, Trash2, PieChart as PieIcon, ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { motion } from 'framer-motion';
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useState } from "react";
import type { DashboardData, ProjectMetrics } from "@/lib/parseExcel";

function ProjectTasksSection({ tasks }: { tasks: NonNullable<DashboardData['projects'][0]['tasks']> }) {
  const [filter, setFilter] = useState("All");
  const [hoveredTask, setHoveredTask] = useState<typeof tasks[0] | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [windowWeeks, setWindowWeeks] = useState(4);
  const [windowOffset, setWindowOffset] = useState(0); // offset in weeks from project start
  const [isExpanded, setIsExpanded] = useState(false);

  // ── Constants ────────────────────────────────────────────────────
  const ROW_HEIGHT = 38;
  const LABEL_WIDTH = 170;
  const BAR_HEIGHT = 24;
  const WEEK_MS = 7 * 24 * 3600 * 1000;

  // Status priority — used ONLY for the table below, never for the Gantt
  const statusPriority: Record<string, number> = {
    "Not Started": 1,
    "In Progress": 2,
    "Completed": 3,
  };

  // ── Derived data ─────────────────────────────────────────────────
  const filteredTasks = tasks.filter(t => filter === "All" || t.status === filter);

  // Gantt: sorted CHRONOLOGICALLY only (professional order)
  const allValidTasks = filteredTasks
    .filter(t => t.startDate && t.endDate)
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

  const projectMinTime = allValidTasks.length > 0
    ? Math.min(...allValidTasks.map(t => new Date(t.startDate).getTime()))
    : Date.now();
  const projectMaxTime = allValidTasks.length > 0
    ? Math.max(...allValidTasks.map(t => new Date(t.endDate).getTime()))
    : Date.now() + WEEK_MS;
  const projectSpan = Math.max(projectMaxTime - projectMinTime, WEEK_MS);
  const totalWeeks = Math.ceil(projectSpan / WEEK_MS);

  // Window bounds
  const maxOffset = Math.max(0, totalWeeks - windowWeeks);
  const clampedOffset = Math.min(windowOffset, maxOffset);
  const windowStartTime = projectMinTime + clampedOffset * WEEK_MS;
  const windowEndTime = windowStartTime + windowWeeks * WEEK_MS;
  const windowSpan = windowEndTime - windowStartTime;

  const shiftWindow = (delta: number) =>
    setWindowOffset(prev => Math.max(0, Math.min(maxOffset, prev + delta)));

  // Tasks visible in current window (overlap with window range)
  const windowTasks = allValidTasks.filter(t => {
    const tStart = new Date(t.startDate).getTime();
    const tEnd = new Date(t.endDate).getTime();
    return tEnd > windowStartTime && tStart < windowEndTime;
  });

  // Ticks for windowed view (one per week + 1)
  const windowTicks = Array.from({ length: windowWeeks + 1 }, (_, i) => {
    const ts = windowStartTime + (i / windowWeeks) * windowSpan;
    return {
      label: new Date(ts).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
      pct: (i / windowWeeks) * 100,
    };
  });

  // Ticks for expanded view
  const expandTicks = Array.from({ length: 8 }, (_, i) => {
    const ts = projectMinTime + (i / 7) * projectSpan;
    return {
      label: new Date(ts).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
      pct: (i / 7) * 100,
    };
  });

  // ── Helpers ───────────────────────────────────────────────────────
  const getBarProps = (t: typeof tasks[0], startRef: number, spanRef: number) => {
    const tStart = new Date(t.startDate).getTime();
    const tEnd = new Date(t.endDate).getTime();
    const rawLeft = ((tStart - startRef) / spanRef) * 100;
    const rawRight = ((tEnd - startRef) / spanRef) * 100;
    const leftPct = Math.max(0, rawLeft);
    const rightPct = Math.min(100, rawRight);
    const widthPct = Math.max(0.8, rightPct - leftPct);
    return { leftPct, widthPct };
  };

  const barColorClass = (status: string) => {
    if (status === "Completed") return "bg-blue-500 text-white";
    if (status === "In Progress") return "bg-emerald-500 text-white";
    if (status === "Not Started") return "bg-amber-400 text-white";
    return "bg-primary/80 text-white";
  };

  // Shared row renderer (used for both windowed and expanded views)
  const renderRows = (
    taskList: typeof tasks,
    startRef: number,
    spanRef: number,
    ticks: { label: string; pct: number }[]
  ) =>
    taskList.map((t, idx) => {
      const { leftPct, widthPct } = getBarProps(t, startRef, spanRef);
      if (widthPct <= 0) return null;
      const barCls = barColorClass(t.status);
      return (
        <div
          key={t.id}
          className={`flex items-center border-b border-border/20 last:border-none ${idx % 2 === 0 ? "bg-muted/10" : "bg-background"}`}
          style={{ height: ROW_HEIGHT }}
        >
          {/* Label */}
          <div
            className="shrink-0 px-4 flex items-center border-r border-border/20 h-full"
            style={{ width: LABEL_WIDTH }}
          >
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-bold text-foreground truncate" title={t.taskName}>
                {t.taskName}
              </span>
              <span className="text-[8px] font-black uppercase tracking-widest text-muted-foreground/60 leading-none">
                {t.status}
              </span>
            </div>
          </div>

          {/* Bar track */}
          <div className="relative flex-1 h-full flex items-center px-2">
            {ticks.map((tick, i) => (
              <div
                key={i}
                className="absolute top-0 bottom-0 border-l border-dashed border-border/20 pointer-events-none"
                style={{ left: `${tick.pct}%` }}
              />
            ))}
            <div
              className={`absolute rounded-md ${barCls} flex items-center shadow-sm hover:brightness-110 transition-all cursor-pointer hover:shadow-md z-10`}
              style={{ left: `${leftPct}%`, width: `max(8px, ${widthPct}%)`, height: BAR_HEIGHT }}
              onMouseEnter={e => { setHoveredTask(t); setMousePos({ x: e.clientX, y: e.clientY }); }}
              onMouseMove={e => setMousePos({ x: e.clientX, y: e.clientY })}
              onMouseLeave={() => setHoveredTask(null)}
            >
              {widthPct > 8 && (
                <span className="text-[9px] font-black truncate px-2 leading-none select-none">
                  {t.taskName}
                </span>
              )}
            </div>
          </div>
        </div>
      );
    });

  // ── JSX ───────────────────────────────────────────────────────────
  return (
    <div className="p-8 border-t border-border/40 bg-card/50">
      {/* Section header + filter pills */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <h3 className="text-xl font-black text-foreground flex items-center gap-2">
          <Zap className="h-5 w-5 text-primary" />
          Project Tasks &amp; Timeline
        </h3>
        <div className="flex bg-muted/60 p-1 rounded-2xl overflow-x-auto shadow-inner border border-border/40">
          {["All", "Not Started", "In Progress", "Completed"].map(status => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs whitespace-nowrap transition-all duration-300 ${
                filter === status
                  ? "bg-primary text-primary-foreground shadow-md scale-[1.02]"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/50"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* ── Windowed Gantt ── */}
      <div className="bg-background border border-border rounded-2xl mb-6 shadow-sm overflow-hidden">
        {/* Controls bar */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/50 bg-muted/20 flex-wrap gap-2">
          {/* Navigation */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => shiftWindow(-1)}
              disabled={clampedOffset === 0}
              className="p-1.5 rounded-lg border border-border/60 hover:bg-muted disabled:opacity-25 disabled:cursor-not-allowed transition-all"
              title="Previous period"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="text-[10px] font-black text-muted-foreground min-w-[120px] text-center">
              {new Date(windowStartTime).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
              {" – "}
              {new Date(windowEndTime).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
            </span>
            <button
              onClick={() => shiftWindow(1)}
              disabled={clampedOffset >= maxOffset}
              className="p-1.5 rounded-lg border border-border/60 hover:bg-muted disabled:opacity-25 disabled:cursor-not-allowed transition-all"
              title="Next period"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-2">
            {/* Week window selector */}
            <div className="flex items-center gap-0.5 bg-muted/60 p-0.5 rounded-xl border border-border/40">
              {[2, 3, 4, 6, 8].map(w => (
                <button
                  key={w}
                  onClick={() => {
                    setWindowWeeks(w);
                    setWindowOffset(prev => Math.min(prev, Math.max(0, totalWeeks - w)));
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                    windowWeeks === w
                      ? "bg-primary text-primary-foreground shadow"
                      : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                  }`}
                >
                  {w}W
                </button>
              ))}
            </div>

            {/* Legend */}
            <div className="hidden sm:flex items-center gap-2 text-[9px] font-black uppercase tracking-wider ml-1">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-blue-500 inline-block" />Done</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-emerald-500 inline-block" />WIP</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-amber-400 inline-block" />Todo</span>
            </div>

            {/* Expand button */}
            <button
              onClick={() => setIsExpanded(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border text-[10px] font-black uppercase tracking-wider hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all ml-1"
              title="Expand full pipeline"
            >
              <Maximize2 className="h-3 w-3" />
              Expand
            </button>
          </div>
        </div>

        {/* Date tick header */}
        <div className="flex items-center border-b border-border/30 bg-muted/10 py-2">
          <div className="shrink-0 px-4" style={{ width: LABEL_WIDTH }}>
            <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">Task</span>
          </div>
          <div className="relative flex-1 h-5 pr-2">
            {windowTicks.map((tick, i) => (
              <span
                key={i}
                className="absolute text-[9px] font-black text-muted-foreground -translate-x-1/2 whitespace-nowrap"
                style={{ left: `${tick.pct}%` }}
              >
                {tick.label}
              </span>
            ))}
          </div>
        </div>

        {/* Rows */}
        {allValidTasks.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground font-black uppercase tracking-wider italic">
            No timeline data for current filter
          </div>
        ) : windowTasks.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted-foreground italic">
            No tasks in this period — use <span className="font-black">← →</span> to navigate or{" "}
            <button onClick={() => setIsExpanded(true)} className="underline font-black hover:text-primary">
              Expand
            </button>{" "}
            to view all.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[560px]">
              {renderRows(windowTasks, windowStartTime, windowSpan, windowTicks)}
            </div>
          </div>
        )}
      </div>

      {/* ── Expanded full-pipeline modal ── */}
      {isExpanded && (
        <div
          className="fixed inset-0 z-[9998] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 md:p-8"
          onClick={e => { if (e.target === e.currentTarget) setIsExpanded(false); }}
        >
          <div className="bg-card border border-border rounded-3xl shadow-2xl w-full max-w-7xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Expanded header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border/50 bg-muted/20 shrink-0">
              <div className="flex items-center gap-3">
                <Zap className="h-5 w-5 text-primary" />
                <h3 className="text-lg font-black">Full Pipeline</h3>
                <span className="text-[10px] font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                  {allValidTasks.length} tasks
                </span>
              </div>
              <div className="flex items-center gap-4">
                <div className="hidden sm:flex items-center gap-3 text-[9px] font-black uppercase tracking-wider">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-blue-500 inline-block" />Done</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-emerald-500 inline-block" />WIP</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-amber-400 inline-block" />Todo</span>
                </div>
                <button
                  onClick={() => setIsExpanded(false)}
                  className="p-2 rounded-xl border border-border hover:bg-muted transition-all"
                  title="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Tick header for expanded view */}
            <div className="flex items-center border-b border-border/30 bg-muted/10 py-2 shrink-0">
              <div className="shrink-0 px-4" style={{ width: LABEL_WIDTH }}>
                <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">Task</span>
              </div>
              <div className="relative flex-1 h-5 pr-4">
                {expandTicks.map((tick, i) => (
                  <span
                    key={i}
                    className="absolute text-[9px] font-black text-muted-foreground -translate-x-1/2 whitespace-nowrap"
                    style={{ left: `${tick.pct}%` }}
                  >
                    {tick.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Scrollable rows */}
            <div className="overflow-y-auto overflow-x-auto flex-1">
              <div className="min-w-[800px]">
                {renderRows(allValidTasks, projectMinTime, projectSpan, expandTicks)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Tooltip ── */}
      {hoveredTask && (
        <div
          className="fixed z-[9999] bg-foreground text-background text-xs p-3.5 rounded-xl shadow-2xl w-[240px] pointer-events-none"
          style={{
            left: mousePos.x + 14,
            top: mousePos.y - 10,
            transform: mousePos.x + 254 > window.innerWidth ? "translateX(calc(-100% - 28px))" : "none",
          }}
        >
          <div
            className="absolute top-3 -left-1.5 w-3 h-3 bg-foreground rotate-45"
            style={{ display: mousePos.x + 254 > window.innerWidth ? "none" : "block" }}
          />
          <p className="font-black text-sm mb-2 pb-2 border-b border-background/20">{hoveredTask.taskName}</p>
          <div className="space-y-1.5 font-medium text-[11px]">
            <p className="flex justify-between items-center">
              <span className="opacity-60">Status</span>
              <span className="font-black px-1.5 py-0.5 bg-background/20 rounded text-[10px] uppercase tracking-wider">{hoveredTask.status}</span>
            </p>
            <p className="flex justify-between items-center">
              <span className="opacity-60">Assignee</span>
              <span className="font-bold">{hoveredTask.assignedTo || "Unassigned"}</span>
            </p>
            <p className="flex justify-between items-center">
              <span className="opacity-60">Hours</span>
              <span className="font-bold text-emerald-400">{hoveredTask.hoursAllocated}h</span>
            </p>
            <p className="flex justify-between items-center">
              <span className="opacity-60">Start → End</span>
              <span className="font-bold text-[10px]">{hoveredTask.startDate} → {hoveredTask.endDate}</span>
            </p>
          </div>
        </div>
      )}

      {/* ── Task Table (status-priority sorted) ── */}
      <div className="bg-background border border-border rounded-xl overflow-hidden shadow-sm max-h-[400px] overflow-y-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-muted text-muted-foreground uppercase font-black tracking-[0.2em] text-[9px] sticky top-0 z-10 shadow-sm">
            <tr>
              <th className="px-6 py-4">Task Name</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Assignee</th>
              <th className="px-6 py-4">Timeline</th>
              <th className="px-6 py-4 text-right">Hrs Allocated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40 font-medium">
            {filteredTasks.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-10 text-center text-muted-foreground font-medium italic">
                  No tasks match the active filter criteria.
                </td>
              </tr>
            ) : (
              [...filteredTasks]
                .sort((a, b) => {
                  const pd = (statusPriority[a.status] || 99) - (statusPriority[b.status] || 99);
                  if (pd !== 0) return pd;
                  return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
                })
                .map(t => (
                  <tr key={t.id} className="hover:bg-muted/40 transition-colors group">
                    <td className="px-6 py-3.5 text-foreground font-bold flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary/50 group-hover:bg-primary transition-colors" />
                      {t.taskName}
                    </td>
                    <td className="px-6 py-3.5">
                      <span className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider border ${
                        t.status === "Completed"
                          ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                          : t.status === "In Progress"
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                          : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                      }`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-muted-foreground">{t.assignedTo || "—"}</td>
                    <td className="px-6 py-3.5 text-muted-foreground text-[11px] font-bold">
                      <span className="opacity-70">{t.startDate}</span>
                      <span className="mx-1 text-border">→</span>
                      <span className="opacity-70">{t.endDate}</span>
                    </td>
                    <td className="px-6 py-3.5 text-right font-black text-emerald-600/90 dark:text-emerald-400">
                      {t.hoursAllocated ? `${t.hoursAllocated}h` : "0h"}
                    </td>
                  </tr>
                ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}



interface Props {
  data: DashboardData;
  selectedProject?: string | null;
  onSelectProject?: (name: string | null) => void;
  onAddProject?: (metadata: {
    name: string;
    description?: string;
    techStack?: string;
    startDate?: string;
    endDate?: string;
    department?: string;
    owner?: string;
    businessUser?: string;
  }) => void;
  onDeleteProject?: (name: string) => void;
  onRenameProject?: (oldName: string, newName: string) => void;
  onDeleteUser?: (projectName: string, userName: string) => void;
  onUpdateUserHours?: (userName: string, hours: number) => void;
  onUpdateUserGlobal?: (userName: string, updates: { designation?: string; tech?: string; location?: string }) => void;
  onUpdateProjectMetrics?: (metrics: Partial<ProjectMetrics>) => void;
  isAddProjectOpen: boolean;
  setIsAddProjectOpen: (open: boolean) => void;
}

export default function ProjectView({ data, selectedProject, onSelectProject, onAddProject, onRenameProject, onDeleteProject, onDeleteUser, onUpdateUserHours, onUpdateUserGlobal, onUpdateProjectMetrics, isAddProjectOpen, setIsAddProjectOpen }: Props) {
  const [editingMember, setEditingMember] = useState<string | null>(null);
  const [editingHours, setEditingHours] = useState("");
  const [editingMetric, setEditingMetric] = useState<string | null>(null);
  const [metricValue, setMetricValue] = useState("");
  const [isRenamingProject, setIsRenamingProject] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isAddKpiOpen, setIsAddKpiOpen] = useState(false);
  const [newKpiName, setNewKpiName] = useState("");
  const [newKpiValue, setNewKpiValue] = useState("");
  const [originalProjName, setOriginalProjName] = useState("");
  const [newProjectName, setNewProjectName] = useState("");
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberHours, setNewMemberHours] = useState("8");

  const handleRenameSubmit = () => {
    if (newProjectName && newProjectName !== selectedProject && onRenameProject) {
      onRenameProject(selectedProject!, newProjectName);
    }
    setIsRenamingProject(false);
  };
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    techStack: "",
    startDate: "",
    endDate: "",
    department: "",
    owner: "",
    businessUser: ""
  });

  const currentDate = new Date();

  const parseExcelDate = (val: any): Date | null => {
    const v = Number(val);
    if (!isNaN(v) && v > 20000) {
      return new Date(Math.round((v - 25569) * 86400 * 1000));
    }
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return;

    if (isEditMode && originalProjName && formData.name !== originalProjName) {
      if (onRenameProject) onRenameProject(originalProjName, formData.name);
    }

    if (onAddProject) {
      onAddProject(formData);
      setIsAddProjectOpen(false);
    }
    setFormData({ name: "", description: "", techStack: "", startDate: "", endDate: "", department: "", owner: "", businessUser: "" });
    setIsAddProjectOpen(false);
    setIsEditMode(false);
  };

  const handleEdit = (member: any) => {
    setEditingMember(member.name);
    setEditingHours(String(member.hours));
  };

  const handleEditSave = (userName: string) => {
    if (onUpdateUserHours) {
      onUpdateUserHours(userName, Number(editingHours));
    }
    setEditingMember(null);
  };

  const project = data.projects.find(p => p.name === selectedProject);

  return (
    <div className="space-y-6">
      {/* Creation Dialog (Must be outside early return to work from header) */}
      <Dialog open={isAddProjectOpen} onOpenChange={(open) => { setIsAddProjectOpen(open); if (!open) setIsEditMode(false); }}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto rounded-3xl p-8 shadow-2xl border border-border">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black text-foreground">
              {isEditMode ? `Edit ${formData.name}` : "Create New Project"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="proj-name">Project Name <span className="text-destructive">*</span></Label>
              <Input
                id="proj-name"
                required
                placeholder="e.g. Asset Management System"
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="proj-tech">Tech Stack</Label>
              <Input
                id="proj-tech"
                placeholder="e.g. React, Node.js, Python"
                value={formData.techStack}
                onChange={e => setFormData({ ...formData, techStack: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="proj-desc">Project Brief / Description</Label>
              <Textarea
                id="proj-desc"
                placeholder="Summarize the project goals and context..."
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
                className="min-h-[80px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="proj-dept">Department</Label>
                <Input
                  id="proj-dept"
                  placeholder="e.g. Digital, IT"
                  value={formData.department}
                  onChange={e => setFormData({ ...formData, department: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="proj-owner">PM / Owner <span className="text-destructive">*</span></Label>
                <Input
                  id="proj-owner"
                  required
                  placeholder="e.g. Michael Scott"
                  value={formData.owner}
                  onChange={e => setFormData({ ...formData, owner: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="proj-business">Business User <span className="text-destructive">*</span></Label>
              <Input
                id="proj-business"
                required
                placeholder="e.g. Strategic Team"
                value={formData.businessUser}
                onChange={e => setFormData({ ...formData, businessUser: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="proj-start">Start Date <span className="text-destructive">*</span></Label>
                <Input
                  id="proj-start"
                  type="date"
                  required
                  value={formData.startDate}
                  onChange={e => setFormData({ ...formData, startDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="proj-end">End Date <span className="text-destructive">*</span></Label>
                <Input
                  id="proj-end"
                  type="date"
                  required
                  value={formData.endDate}
                  onChange={e => setFormData({ ...formData, endDate: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter className="pt-4">
              <Button type="submit" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-6 text-lg font-bold rounded-xl shadow-md">
                {isEditMode ? "Save Changes" : "Confirm & Create Project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
        {data.projects.map((p) => {
          const isSelected = selectedProject === p.name;
          const currentTotalAllocation = p.users.reduce((sum, u) => sum + u.hours, 0);

          return (
            <div
              key={p.name}
              className={`group flex items-center justify-between rounded-xl border p-2.5 cursor-pointer transition-all duration-300 hover:shadow-md ${isSelected
                  ? 'bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/20'
                  : 'bg-card text-foreground border-border hover:border-primary/40 hover:bg-muted/50'
                }`}
              onClick={() => onSelectProject && onSelectProject(isSelected ? null : p.name)}
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div className={`p-2 rounded-lg shrink-0 ${isSelected ? 'bg-white/20' : 'bg-primary/5 text-primary'}`}>
                  <Briefcase className="h-4 w-4" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-fluid-xs tracking-tight truncate">{p.name}</span>
                  <span className={`text-[8px] uppercase font-black tracking-widest truncate ${isSelected ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                    {p.metrics?.department || "General"}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 ml-2">
                <div className={`px-2 py-0.5 rounded-full text-[9px] font-black ${isSelected ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'}`}>
                  {currentTotalAllocation}h / {p.userCount}p
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onDeleteProject) onDeleteProject(p.name);
                  }}
                  className={`flex items-center justify-center p-1.5 rounded-full transition-opacity ${isSelected ? 'hover:bg-white/20 text-white' : 'text-muted-foreground hover:bg-destructive/10 hover:text-destructive opacity-0 group-hover:opacity-100'
                    }`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {!selectedProject || !project ? (
        <div className="flex flex-col items-center justify-center p-20 border-2 border-dashed rounded-[2.5rem] bg-muted/20 mt-8">
          <div className="bg-primary/10 p-6 rounded-3xl mb-6 shadow-xl shadow-primary/5">
            <Zap className="h-12 w-12 text-primary" />
          </div>
          <h3 className="text-2xl font-black mb-2 text-foreground tracking-tight">No Project Selected</h3>
          <p className="text-muted-foreground text-sm max-w-sm text-center mb-8 font-medium leading-relaxed">
            Select an active project from the grid above to view deep-dive analytics and resource distribution.
          </p>
          <Button onClick={() => setIsAddProjectOpen(true)} className="rounded-2xl px-10 py-7 text-lg font-black bg-primary hover:bg-primary/90 shadow-xl shadow-primary/20 transition-all hover:scale-[1.02]">
            <Plus className="h-5 w-5 mr-3" /> Create First Project
          </Button>
        </div>
      ) : (
        <div className="mt-8 animate-in fade-in slide-in-from-bottom-6 duration-500">
          {data.projects.filter(p => p.name === selectedProject).map(p => (
            <div key={p.name} className="rounded-[2.5rem] border border-border/60 bg-card shadow-2xl shadow-foreground/5 overflow-hidden">
              <div className="px-10 py-10 border-b border-border/40 bg-muted/30">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                  <div>
                    <h3 className="font-bold text-fluid-xl text-foreground mb-1 flex items-center gap-3">
                      {isRenamingProject ? (
                        <input
                          autoFocus
                          className="bg-transparent border-b-2 border-primary/40 outline-none w-full max-lg animate-in zoom-in-95 duration-200"
                          value={newProjectName}
                          onChange={e => setNewProjectName(e.target.value)}
                          onBlur={handleRenameSubmit}
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleRenameSubmit();
                            if (e.key === 'Escape') setIsRenamingProject(false);
                          }}
                        />
                      ) : (
                        <>
                          {p.name}
                          <button
                            onClick={() => { setIsRenamingProject(true); setNewProjectName(p.name); }}
                            className="p-1.5 hover:bg-muted rounded-lg transition-colors opacity-40 hover:opacity-100"
                            title="Rename Project Global"
                          >
                            <Pencil className="h-5 w-5" />
                          </button>
                        </>
                      )}
                    </h3>
                    <div className="flex items-center gap-4">
                      <p className="text-fluid-sm text-muted-foreground flex items-center gap-2">
                        <Users className="h-4 w-4 text-primary" />
                        {p.totalAllocation} hours from {p.userCount} team member{p.userCount !== 1 ? "s" : ""}
                      </p>
                      <button
                        onClick={() => {
                          setFormData({
                            name: p.name,
                            description: p.metrics?.description || "",
                            techStack: p.metrics?.techStack || "",
                            startDate: p.metrics?.startDate || "",
                            endDate: p.metrics?.endDate || "",
                            department: p.metrics?.department || "",
                            owner: p.metrics?.owner || "",
                            businessUser: p.metrics?.businessUser || ""
                          });
                          setOriginalProjName(p.name);
                          setIsEditMode(true);
                          setIsAddProjectOpen(true);
                        }}
                        className="text-fluid-xs font-black uppercase tracking-widest bg-primary/10 text-primary hover:bg-primary/20 px-3 py-1 rounded-md transition-all flex items-center gap-1.5"
                      >
                        <Pencil className="h-3 w-3" /> Edit Settings
                      </button>
                    </div>
                  </div>
                </div>

                {p.metrics && (
                  <div className="space-y-6">
                    {/* Consolidated TOP Section: Project Overview */}
                    <div className="bg-primary/5 rounded-xl p-6 border border-primary/10 relative overflow-hidden group">
                      <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <FileText className="h-24 w-24 text-primary rotate-12" />
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground text-fluid-xs font-black uppercase tracking-[0.2em] mb-4">
                        <div className="h-1 w-4 bg-primary rounded-full" />
                        Project Intent
                      </div>
                      <p className="text-fluid-sm text-foreground leading-relaxed font-semibold relative z-10">
                        {p.metrics.description || "No project description provided."}
                      </p>

                      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div className="flex items-center gap-3 bg-card border border-border rounded-xl p-4 group/stat relative shadow-sm">
                          <UserCheck className="h-5 w-5 text-primary" />
                          <div className="flex flex-col">
                            <span className="text-[9px] text-muted-foreground font-black uppercase tracking-tighter">Project Owner</span>
                            {editingMetric === 'owner' ? (
                              <input
                                autoFocus
                                className="bg-transparent border-b border-primary/30 outline-none w-full font-black text-sm text-foreground"
                                value={metricValue}
                                onChange={e => setMetricValue(e.target.value)}
                                onBlur={() => { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ owner: metricValue }); setEditingMetric(null); }}
                                onKeyDown={e => { if (e.key === 'Enter') { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ owner: metricValue }); setEditingMetric(null); } }}
                              />
                            ) : (
                              <span
                                className="text-sm font-black text-foreground cursor-pointer hover:underline"
                                onClick={() => { setEditingMetric('owner'); setMetricValue(p.metrics!.owner || ""); }}
                              >
                                {p.metrics.owner || "Unassigned"}
                              </span>
                            )}
                          </div>
                          <Pencil className="h-3 w-3 absolute top-2 right-2 opacity-0 group-hover/stat:opacity-40" />
                        </div>
                        <div className="flex items-center gap-3 bg-card border border-border rounded-xl p-4 group/stat relative shadow-sm">
                          <Globe className="h-5 w-5 text-primary" />
                          <div className="flex flex-col">
                            <span className="text-[9px] text-muted-foreground font-black uppercase tracking-tighter">Technology Stack</span>
                            {editingMetric === 'techStack' ? (
                              <input
                                autoFocus
                                className="bg-transparent border-b border-primary/30 outline-none w-full font-black text-sm text-foreground"
                                value={metricValue}
                                onChange={e => setMetricValue(e.target.value)}
                                onBlur={() => { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ techStack: metricValue }); setEditingMetric(null); }}
                                onKeyDown={e => { if (e.key === 'Enter') { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ techStack: metricValue }); setEditingMetric(null); } }}
                              />
                            ) : (
                              <span
                                className="text-sm font-black text-foreground cursor-pointer hover:underline"
                                onClick={() => { setEditingMetric('techStack'); setMetricValue(p.metrics!.techStack || ""); }}
                              >
                                {p.metrics.techStack || "Not Specified"}
                              </span>
                            )}
                          </div>
                          <Pencil className="h-3 w-3 absolute top-2 right-2 opacity-0 group-hover/stat:opacity-40" />
                        </div>
                        <div className="flex flex-col gap-2 bg-emerald-500/5 rounded-xl p-4 border border-emerald-500/10 shadow-sm transition-all group/progress relative">
                          <div className="flex justify-between text-[9px] text-muted-foreground font-black uppercase tracking-widest">
                            <span className="flex items-center gap-1.5"><Zap className="h-3 w-3 text-emerald-500" /> Completion</span>
                            {editingMetric === 'manualPercent' ? (
                              <input
                                autoFocus
                                type="number"
                                className="bg-transparent border-b border-emerald-500/30 outline-none w-10 text-right font-black text-emerald-700 text-[10px]"
                                value={metricValue}
                                onChange={e => setMetricValue(e.target.value)}
                                onBlur={() => { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ manualPercent: Number(metricValue) }); setEditingMetric(null); }}
                                onKeyDown={e => { if (e.key === 'Enter') { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ manualPercent: Number(metricValue) }); setEditingMetric(null); } }}
                              />
                            ) : (
                              <span
                                className="text-emerald-700 text-[10px] font-black cursor-pointer hover:underline"
                                onClick={() => { setEditingMetric('manualPercent'); setMetricValue(String(p.metrics!.manualPercent || 0)); }}
                              >
                                {p.metrics?.manualPercent || 0}%
                              </span>
                            )}
                          </div>
                          <Progress
                            value={p.metrics?.manualPercent || 0}
                            className="h-1 bg-muted shadow-inner [&>div]:bg-emerald-500"
                          />
                          <Pencil className="h-2 w-2 absolute top-1 right-1 opacity-0 group-hover/progress:opacity-40 text-emerald-500" />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {p.metrics.status && (() => {
                        const statusLower = p.metrics.status.toLowerCase();
                        let statusColors = "bg-[#2563EB] border-transparent text-white";
                        let iconColors = "bg-white/20 text-white";
                        let labelColors = "text-white/70";

                        if (statusLower.includes('track')) {
                          statusColors = "bg-emerald-600 border-transparent text-white";
                        } else if (statusLower.includes('complete') || statusLower.includes('done')) {
                          statusColors = "bg-blue-600 border-transparent text-white";
                        } else if (statusLower.includes('block')) {
                          statusColors = "bg-red-600 border-transparent text-white";
                        } else if (statusLower.includes('delay')) {
                          statusColors = "bg-amber-500 border-transparent text-white";
                        }

                        iconColors = "bg-white/20 text-white";
                        labelColors = "text-white/80";

                        return (
                          <motion.div
                            whileHover={{ scale: 1.05, boxShadow: "0px 10px 20px rgba(0,0,0,0.2)", y: -2 }}
                            transition={{ type: "spring", stiffness: 300, damping: 20 }}
                            className={`group border rounded-lg p-4 flex items-center gap-3 relative transition-colors shadow-md h-full ${statusColors}`}
                          >
                            <div className={`p-2.5 rounded-full ${iconColors} shrink-0`}>
                              <CheckCircle2 className="h-5 w-5" />
                            </div>
                            <div className="flex-1 overflow-hidden">
                              <p className={`text-[10px] font-bold uppercase tracking-wider ${labelColors}`}>Status</p>
                              {editingMetric === 'status' ? (
                                <Select
                                  defaultValue={p.metrics.status}
                                  onValueChange={(val) => {
                                    if (onUpdateProjectMetrics) onUpdateProjectMetrics({ status: val });
                                    setEditingMetric(null);
                                  }}
                                  onOpenChange={(open) => { if (!open) setEditingMetric(null); }}
                                >
                                  <SelectTrigger className="bg-transparent border-white/30 text-white font-bold h-8">
                                    <SelectValue placeholder="Select Status" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="Completed">Completed</SelectItem>
                                    <SelectItem value="On Track">On Track</SelectItem>
                                    <SelectItem value="Delay">Delay</SelectItem>
                                    <SelectItem value="Blocked">Blocked</SelectItem>
                                  </SelectContent>
                                </Select>
                              ) : (
                                <p
                                  className="text-sm font-bold truncate cursor-pointer hover:underline flex items-center gap-2"
                                  onClick={() => { setEditingMetric('status'); setMetricValue(p.metrics!.status || ""); }}
                                >
                                  {p.metrics.status || "N/A"}
                                  <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-100" />
                                </p>
                              )}
                            </div>
                          </motion.div>
                        );
                      })()}

                      {p.metrics.sprint && (
                        <motion.div
                          whileHover={{ scale: 1.05, boxShadow: "0px 10px 20px rgba(0,0,0,0.2)", y: -2 }}
                          transition={{ type: "spring", stiffness: 300, damping: 20 }}
                          className="group bg-indigo-600 border-transparent rounded-lg p-4 flex items-center gap-3 relative transition-colors shadow-md text-white h-full"
                        >
                          <div className="bg-white/20 rounded-full p-2.5 shrink-0">
                            <Flag className="h-5 w-5 text-white" />
                          </div>
                          <div className="flex-1 overflow-hidden">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">Sprint</p>
                            {editingMetric === 'sprint' ? (
                              <input
                                autoFocus
                                className="bg-transparent border-b border-white/30 outline-none w-full font-bold text-lg text-white"
                                value={metricValue}
                                onChange={e => setMetricValue(e.target.value)}
                                onBlur={() => { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ sprint: metricValue }); setEditingMetric(null); }}
                                onKeyDown={e => { if (e.key === 'Enter') { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ sprint: metricValue }); setEditingMetric(null); } }}
                              />
                            ) : (
                              <p
                                className="text-lg font-bold text-white cursor-pointer hover:underline flex items-center gap-2 truncate"
                                onClick={() => { setEditingMetric('sprint'); setMetricValue(p.metrics!.sprint || ""); }}
                              >
                                {p.metrics.sprint || "N/A"}
                                <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-100" />
                              </p>
                            )}
                          </div>
                        </motion.div>
                      )}

                      {p.metrics.totalStoryPts !== undefined && (
                        <motion.div
                          whileHover={{ scale: 1.05, boxShadow: "0px 10px 20px rgba(0,0,0,0.2)", y: -2 }}
                          transition={{ type: "spring", stiffness: 300, damping: 20 }}
                          className="bg-amber-600 border-transparent rounded-lg p-4 flex items-center gap-3 transition-colors shadow-md text-white group relative h-full"
                        >
                          <div className="bg-white/20 rounded-full p-2.5 shrink-0">
                            <Zap className="h-5 w-5 text-white" />
                          </div>
                          <div className="flex-1 overflow-hidden">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">Story Points</p>
                            <div className="flex items-baseline gap-1">
                              {editingMetric === 'burnedStoryPts' ? (
                                <input
                                  autoFocus
                                  type="number"
                                  className="bg-transparent border-b border-white/30 outline-none w-16 font-black text-xl text-white"
                                  value={metricValue}
                                  onChange={e => setMetricValue(e.target.value)}
                                  onBlur={() => { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ burnedStoryPts: Number(metricValue) }); setEditingMetric(null); }}
                                  onKeyDown={e => { if (e.key === 'Enter') { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ burnedStoryPts: Number(metricValue) }); setEditingMetric(null); } }}
                                />
                              ) : (
                                <p
                                  className="text-xl font-black text-white cursor-pointer hover:underline flex items-center gap-1"
                                  onClick={() => { setEditingMetric('burnedStoryPts'); setMetricValue(String(p.metrics!.burnedStoryPts || 0)); }}
                                >
                                  {p.metrics.burnedStoryPts || 0}
                                  <Plus className="h-3 w-3 opacity-40 hover:opacity-100" />
                                </p>
                              )}
                              <p className="text-xs text-white/70 font-bold">/</p>
                              {editingMetric === 'totalStoryPts' ? (
                                <input
                                  autoFocus
                                  type="number"
                                  className="bg-transparent border-b border-white/30 outline-none w-16 font-bold text-xs text-white"
                                  value={metricValue}
                                  onChange={e => setMetricValue(e.target.value)}
                                  onBlur={() => { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ totalStoryPts: Number(metricValue) }); setEditingMetric(null); }}
                                  onKeyDown={e => { if (e.key === 'Enter') { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ totalStoryPts: Number(metricValue) }); setEditingMetric(null); } }}
                                />
                              ) : (
                                <p
                                  className="text-xs text-white/70 font-bold cursor-pointer hover:underline"
                                  onClick={() => { setEditingMetric('totalStoryPts'); setMetricValue(String(p.metrics!.totalStoryPts || 0)); }}
                                >
                                  {p.metrics.totalStoryPts}
                                </p>
                              )}
                            </div>
                          </div>
                          <Pencil className="h-3 w-3 absolute top-2 right-2 opacity-0 group-hover:opacity-60 text-white" />
                        </motion.div>
                      )}

                      {p.metrics.estHours !== undefined && (
                        <motion.div
                          whileHover={{ scale: 1.05, boxShadow: "0px 10px 20px rgba(0,0,0,0.2)", y: -2 }}
                          transition={{ type: "spring", stiffness: 300, damping: 20 }}
                          className="group bg-sky-700 border-transparent rounded-lg p-4 flex items-center gap-3 transition-colors shadow-md text-white relative h-full"
                        >
                          <div className="bg-white/20 rounded-full p-2.5 shrink-0">
                            <Clock className="h-5 w-5 text-white" />
                          </div>
                          <div className="flex-1 overflow-hidden">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">Planned/Burned</p>
                            <div className="flex items-baseline gap-1">
                              <p className="text-xl font-black text-white">
                                {p.metrics.hoursBurned !== undefined ? p.metrics.hoursBurned : (p.totalAllocation || 0)}
                              </p>
                              <p className="text-xs text-white/70 font-bold">/</p>
                              {editingMetric === 'estHours' ? (
                                <input
                                  autoFocus
                                  type="number"
                                  className="bg-transparent border-b border-white/30 outline-none w-20 text-xs font-bold text-white"
                                  value={metricValue}
                                  onChange={e => setMetricValue(e.target.value)}
                                  onBlur={() => { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ estHours: Number(metricValue) }); setEditingMetric(null); }}
                                  onKeyDown={e => { if (e.key === 'Enter') { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ estHours: Number(metricValue) }); setEditingMetric(null); } }}
                                />
                              ) : (
                                <p
                                  className="text-xs text-white/70 font-bold cursor-pointer hover:underline font-black"
                                  onClick={() => { setEditingMetric('estHours'); setMetricValue(String(p.metrics!.estHours || 0)); }}
                                >
                                  {p.metrics.estHours} hrs
                                </p>
                              )}
                            </div>
                          </div>
                          <Pencil className="h-3 w-3 absolute top-2 right-2 opacity-0 group-hover:opacity-60 text-white" />
                        </motion.div>
                      )}

                      {(p.metrics.startDate !== undefined || p.metrics.endDate !== undefined) && (() => {
                        const formatExcelDate = (val: any) => {
                          if (!val) return "N/A";
                          if (typeof val === 'string' && isNaN(Number(val))) return val;
                          const num = Number(val);
                          if (isNaN(num)) return "N/A";
                          const date = new Date(new Date(1899, 11, 30).getTime() + num * 86400000);
                          return date.toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' });
                        };
                        return (
                          <motion.div
                            whileHover={{ scale: 1.05, boxShadow: "0px 10px 20px rgba(0,0,0,0.2)", y: -2 }}
                            transition={{ type: "spring", stiffness: 300, damping: 20 }}
                            className="group bg-teal-600 border-transparent rounded-lg p-4 flex items-center gap-3 transition-colors shadow-md text-white relative h-full"
                          >
                            <div className="bg-white/20 rounded-full p-2.5 shrink-0">
                              <CalendarDays className="h-5 w-5 text-white" />
                            </div>
                            <div className="flex-1 overflow-hidden">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">Timeline</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <div className="flex-1 overflow-hidden" title="Start Date">
                                  {editingMetric === 'startDate' ? (
                                    <input
                                      autoFocus type="date"
                                      className="bg-transparent border-b border-white/30 outline-none w-full font-bold text-[11px] text-white"
                                      value={metricValue}
                                      onChange={e => setMetricValue(e.target.value)}
                                      onBlur={() => { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ startDate: metricValue }); setEditingMetric(null); }}
                                      onKeyDown={e => { if (e.key === 'Enter') { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ startDate: metricValue }); setEditingMetric(null); } }}
                                    />
                                  ) : (
                                    <p
                                      className="text-[11px] font-bold text-white cursor-pointer hover:underline truncate"
                                      onClick={() => { setEditingMetric('startDate'); setMetricValue(typeof p.metrics!.startDate === 'string' ? p.metrics!.startDate : ""); }}
                                    >
                                      {formatExcelDate(p.metrics.startDate)}
                                    </p>
                                  )}
                                </div>
                                <span className="text-white/50 text-[10px] font-black shrink-0">-</span>
                                <div className="flex-1 overflow-hidden" title="End Date">
                                  {editingMetric === 'endDate' ? (
                                    <input
                                      autoFocus type="date"
                                      className="bg-transparent border-b border-white/30 outline-none w-full font-bold text-[11px] text-white"
                                      value={metricValue}
                                      onChange={e => setMetricValue(e.target.value)}
                                      onBlur={() => { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ endDate: metricValue }); setEditingMetric(null); }}
                                      onKeyDown={e => { if (e.key === 'Enter') { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ endDate: metricValue }); setEditingMetric(null); } }}
                                    />
                                  ) : (
                                    <p
                                      className="text-[11px] font-bold text-white cursor-pointer hover:underline truncate"
                                      onClick={() => { setEditingMetric('endDate'); setMetricValue(typeof p.metrics!.endDate === 'string' ? p.metrics!.endDate : ""); }}
                                    >
                                      {formatExcelDate(p.metrics.endDate)}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                            <Pencil className="h-3 w-3 absolute top-2 right-2 opacity-0 group-hover:opacity-60 text-white" />
                          </motion.div>
                        );
                      })()}

                      {/* Render Custom Dynamic KPIs */}
                      {Object.entries(p.metrics).map(([key, value]) => {
                        const systemKeys = ['status', 'sprint', 'totalStoryPts', 'burnedStoryPts', 'estHours', 'hoursBurned', 'startDate', 'endDate', 'description', 'techStack', 'department', 'owner', 'businessUser', 'completion', 'manualPercent'];
                        if (systemKeys.includes(key) || typeof value === 'object') return null;

                        return (
                          <motion.div
                            key={key}
                            whileHover={{ scale: 1.05, boxShadow: "0px 10px 20px rgba(0,0,0,0.1)", y: -2 }}
                            transition={{ type: "spring", stiffness: 300, damping: 20 }}
                            className="bg-card border border-border rounded-lg p-4 flex items-center gap-3 transition-colors shadow-md text-foreground group relative h-full"
                          >
                            <div className="bg-primary/10 rounded-full p-2.5 shrink-0">
                              <BarChart4 className="h-5 w-5 text-primary" />
                            </div>
                            <div className="flex-1 overflow-hidden">
                              <p className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">{key}</p>
                              {editingMetric === key ? (
                                <input
                                  autoFocus
                                  className="bg-transparent border-b border-primary/30 outline-none w-full font-black text-fluid-lg text-foreground"
                                  value={metricValue}
                                  onChange={e => setMetricValue(e.target.value)}
                                  onBlur={() => { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ [key]: metricValue }); setEditingMetric(null); }}
                                  onKeyDown={e => { if (e.key === 'Enter') { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ [key]: metricValue }); setEditingMetric(null); } }}
                                />
                              ) : (
                                <div className="flex items-center justify-between">
                                  <p
                                    className="text-fluid-lg font-black text-foreground cursor-pointer hover:underline truncate"
                                    onClick={() => { setEditingMetric(key); setMetricValue(String(value)); }}
                                  >
                                    {String(value)}
                                    <Plus className="h-2 w-2 ml-1 opacity-40" />
                                  </p>
                                  <button
                                    onClick={() => { if (confirm(`Remove custom KPI ${key}?`)) { if (onUpdateProjectMetrics) onUpdateProjectMetrics({ [key]: null }); } }}
                                    className="p-1 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}

                      {/* Add New Custom KPI Card Placeholder */}
                      <Dialog open={isAddKpiOpen} onOpenChange={setIsAddKpiOpen}>
                        <DialogTrigger asChild>
                          <button className="border-2 border-dashed border-muted-foreground/20 rounded-lg p-4 flex flex-col items-center justify-center gap-2 transition-all hover:bg-muted/30 hover:border-primary/30 group min-h-[90px] h-full w-full">
                            <Plus className="h-6 w-6 text-muted-foreground group-hover:text-primary transition-colors" />
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground group-hover:text-primary transition-colors">Add KPI</span>
                          </button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md rounded-3xl p-8 border border-border shadow-xl">
                          <DialogHeader>
                            <DialogTitle className="text-2xl font-black text-foreground">New KPI Metric</DialogTitle>
                            <DialogDescription className="text-muted-foreground text-xs">Define a custom tracking metric for this project.</DialogDescription>
                          </DialogHeader>
                          <div className="space-y-6 pt-6">
                            <div className="space-y-2">
                              <Label htmlFor="kpi-name" className="text-sm font-bold uppercase tracking-wider text-[10px]">Metric Name</Label>
                              <Input
                                id="kpi-name"
                                placeholder="e.g. Bug Count, Velocity, Morale"
                                className="py-6"
                                value={newKpiName}
                                onChange={e => setNewKpiName(e.target.value)}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="kpi-value" className="text-sm font-bold uppercase tracking-wider text-[10px]">Initial Value</Label>
                              <Input
                                id="kpi-value"
                                placeholder="e.g. 15, High, On Track"
                                className="py-6"
                                value={newKpiValue}
                                onChange={e => setNewKpiValue(e.target.value)}
                              />
                            </div>
                            <Button
                              disabled={!newKpiName}
                              onClick={() => {
                                if (onUpdateProjectMetrics) onUpdateProjectMetrics({ [newKpiName]: newKpiValue });
                                setNewKpiName("");
                                setNewKpiValue("");
                                setIsAddKpiOpen(false);
                              }}
                              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-8 text-lg font-black rounded-2xl shadow-xl transition-all"
                            >
                              Confirm & Add Metric
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 space-y-8">
                {/* Unified Project Oversight Area */}
                <div className="bg-card border border-border/60 rounded-[2rem] p-8 shadow-xl">
                  {/* Project Overall Completion (Single Bar) */}
                  <div className="mb-10">
                    <div className="flex justify-between text-[11px] text-muted-foreground mb-4 font-black uppercase tracking-[0.2em]">
                      <span className="flex items-center gap-3"><Zap className="h-4 w-4 text-emerald-500" /> Overall Project Completion</span>
                      <span className="text-emerald-700 text-sm font-black tracking-tighter">{p.metrics?.manualPercent || 0}%</span>
                    </div>
                    <Progress
                      value={p.metrics?.manualPercent || 0}
                      className="h-3 bg-muted shadow-inner [&>div]:bg-emerald-500"
                    />
                  </div>

                  <div className="flex items-center gap-3 mb-6">
                    <Users className="h-5 w-5 text-primary" />
                    <h4 className="text-[11px] font-black text-foreground uppercase tracking-[0.25em]">Team Member Allocation</h4>
                  </div>
                  <div className="divide-y divide-border/40 bg-primary/[0.02] rounded-2xl overflow-hidden border border-border/40">
                    {p.users.map((u, i) => (
                      <div key={i} className="py-4 hover:bg-accent/5 transition-colors px-2 rounded-lg group">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => onDeleteUser && onDeleteUser(p.name, u.name)}
                              className="text-muted-foreground hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all p-1 hover:bg-red-50 rounded"
                              title="Remove from project"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                            <div className="flex flex-col">
                              <p className="font-medium text-foreground text-fluid-sm">{u.name}</p>
                              {editingMember === u.name + '_designation' ? (
                                <input
                                  autoFocus
                                  className="bg-transparent border-b border-primary/30 outline-none w-full font-bold text-fluid-xs text-muted-foreground"
                                  value={editingHours}
                                  onChange={e => setEditingHours(e.target.value)}
                                  onBlur={() => {
                                    if (onUpdateUserGlobal) onUpdateUserGlobal(u.name, { designation: editingHours });
                                    setEditingMember(null);
                                  }}
                                  onKeyDown={e => { if (e.key === 'Enter') { if (onUpdateUserGlobal) onUpdateUserGlobal(u.name, { designation: editingHours }); setEditingMember(null); } }}
                                />
                              ) : (
                                <p
                                  className="text-fluid-xs text-muted-foreground cursor-pointer hover:underline"
                                  onClick={() => { setEditingMember(u.name + '_designation'); setEditingHours(u.designation || ""); }}
                                >
                                  {u.designation}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-2">
                              {editingMember === u.name ? (
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    autoFocus
                                    className="w-16 px-2 py-1 border rounded text-right bg-background font-bold text-xs"
                                    value={editingHours}
                                    onChange={e => setEditingHours(e.target.value)}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') {
                                        if (onUpdateUserHours) onUpdateUserHours(u.name, parseFloat(editingHours) || 0);
                                        setEditingMember(null);
                                      }
                                      if (e.key === 'Escape') setEditingMember(null);
                                    }}
                                  />
                                  <button
                                    onClick={() => {
                                      if (onUpdateUserHours) onUpdateUserHours(u.name, parseFloat(editingHours) || 0);
                                      setEditingMember(null);
                                    }}
                                    className="p-1 bg-primary text-primary-foreground rounded hover:bg-primary/90"
                                  >
                                    <Check className="h-3 w-3" />
                                  </button>
                                </div>
                              ) : (
                                <span
                                  onClick={() => {
                                    setEditingMember(u.name);
                                    setEditingHours(u.hours.toString());
                                  }}
                                  className="font-semibold text-primary text-fluid-xs bg-primary/10 px-2.5 py-1 rounded-full cursor-pointer hover:bg-primary/20 transition-colors"
                                >
                                  {u.hours} hrs
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <Progress
                          value={(u.hours / Math.max(1, p.totalAllocation)) * 100}
                          className="h-1 bg-muted ml-7"
                        />
                      </div>
                    ))}
                    {p.users.length === 0 && (
                      <p className="py-4 text-sm text-muted-foreground italic text-center">No allocations assigned to this project.</p>
                    )}
                  </div>

                  {/* Add Member Section */}
                  <div className="mt-4 pt-4 border-t border-dashed border-border/50">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3">Add Member to Project</p>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-[200px]">
                        <input
                          list={`user-suggestions-${p.name}`}
                          className="w-full px-3 py-2 border rounded-lg text-sm bg-background/50 focus:ring-2 focus:ring-primary outline-none transition-all"
                          placeholder="Search or enter new member name..."
                          value={newMemberName}
                          onChange={e => setNewMemberName(e.target.value)}
                        />
                        <datalist id={`user-suggestions-${p.name}`}>
                          {data.users.filter(u => !p.users.some(pu => pu.name === u.name)).map(u => (
                            <option key={u.name} value={u.name}>{u.name} ({u.designation})</option>
                          ))}
                        </datalist>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          className="w-24 px-3 py-2 border rounded-lg text-right bg-background/50 font-bold focus:ring-2 focus:ring-primary outline-none"
                          value={newMemberHours}
                          onChange={e => setNewMemberHours(e.target.value)}
                        />
                        <span className="text-xs font-bold text-muted-foreground">hrs</span>
                      </div>
                      <button
                        onClick={() => {
                          if (!newMemberName) return;
                          if (onUpdateUserHours) onUpdateUserHours(newMemberName, parseFloat(newMemberHours) || 0);
                          setNewMemberName("");
                          setNewMemberHours("8");
                        }}
                        className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-primary/90 transition-all shadow-md active:scale-95"
                      >
                        <Plus className="h-4 w-4" /> Assign
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* BOTTOM Section: Data Insights & Visualization
              <div className="mt-8 pt-8 border-t border-border">
                <div className="bg-muted/30 rounded-2xl p-8 border border-border/50 shadow-sm transition-all hover:bg-muted/40">
                  <div className="flex flex-col md:flex-row items-center justify-between gap-8">
                    <div className="flex-1 space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-primary/10 rounded-xl">
                          <PieIcon className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                           <h4 className="text-lg font-black text-foreground uppercase tracking-wider">Execution Balance</h4>
                           <p className="text-xs text-muted-foreground font-medium">Relative distribution of all tracked numeric project KPIs.</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mt-6">
                         <div className="bg-background/80 rounded-lg p-3 border border-border shadow-xs">
                           <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">Status</p>
                           <span className="text-xs font-bold text-foreground">{p.metrics.status || "N/A"}</span>
                         </div>
                         <div className="bg-background/80 rounded-lg p-3 border border-border shadow-xs">
                           <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">Burn Velocity</p>
                           <span className="text-xs font-bold text-emerald-600">{p.metrics.manualPercent || 0}%</span>
                         </div>
                      </div>
                    </div>
                    
                    <div className="w-full md:w-[350px] flex items-center justify-center">
                      {(() => {
                          const chartData = Object.entries(p.metrics)
                              .filter(([key, value]) => 
                                  typeof value === 'number' && 
                                  !['manualPercent', 'totalStoryPts', 'estHours', 'storyPtsPercent', 'completion'].includes(key) &&
                                  value > 0
                              )
                              .map(([name, value]) => ({ 
                                  name: name === 'burnedStoryPts' ? 'SP' : name === 'hoursBurned' ? 'Hours' : name, 
                                  value 
                              }));

                          if (chartData.length === 0) {
                              return (
                                  <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed border-muted-foreground/10 rounded-2xl bg-background/20 w-full">
                                      <BarChart4 className="h-8 w-8 text-muted-foreground/20 mb-2" />
                                      <p className="text-[10px] text-muted-foreground/30 font-black uppercase">No visual data available</p>
                                  </div>
                              );
                          }

                          const COLORS = [
                            'hsl(var(--kpi-orange))', 
                            'hsl(var(--kpi-green))', 
                            '#f97316', 
                            '#10b981', 
                            '#ea580c', 
                            '#059669'
                          ];

                          return (
                              <div className="h-[280px] w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                      <PieChart>
                                          <Pie
                                              data={chartData}
                                              cx="50%"
                                              cy="50%"
                                              innerRadius={65}
                                              outerRadius={90}
                                              paddingAngle={5}
                                              dataKey="value"
                                              animationDuration={1800}
                                              animationBegin={0}
                                          >
                                              {chartData.map((entry, index) => (
                                                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} className="stroke-background stroke-[4px] hover:stroke-[6px] transition-all cursor-pointer outline-none" />
                                              ))}
                                          </Pie>
                                          <Tooltip 
                                              contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold' }}
                                              itemStyle={{ color: 'hsl(var(--foreground))' }}
                                          />
                                          <Legend 
                                              verticalAlign="bottom" 
                                              height={36}
                                              iconType="circle"
                                              iconSize={8}
                                              formatter={(value) => <span className="text-[10px] font-black uppercase text-muted-foreground ml-1.5">{value}</span>}
                                          />
                                      </PieChart>
                                  </ResponsiveContainer>
                              </div>
                          );
                      })()}
                    </div>
                  </div>
                </div>
              </div> */}

              {/* NEW TASKS SECTION */}
              {p.tasks && p.tasks.length > 0 && (
                <ProjectTasksSection tasks={p.tasks} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

