import React, { useState, useCallback, useEffect } from "react";
import * as XLSX from "xlsx";
import { Upload, Clock, User, FileText, MessageSquare, Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TaskCardData {
  id?: number;
  task?: string;
  taskDescription?: string;
  time?: string;
  devName?: string;
  comments?: string;
  projectName?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  additionalData?: Record<string, any>;
}

export default function TaskView({ users = [] }: { users?: {name: string}[] }) {
  const [tasks, setTasks] = useState<TaskCardData[]>([]);
  const [loading, setLoading] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedTaskDetails, setSelectedTaskDetails] = useState<TaskCardData | null>(null);
  const [formData, setFormData] = useState<TaskCardData>({
    task: "",
    taskDescription: "",
    time: "",
    devName: "",
    comments: ""
  });

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("http://localhost:8000/api/tasks");
      const data = await res.json();
      if (data.tasks) {
        const mapped = data.tasks.map((t: any) => ({
          id: t.id,
          task: t.taskName,
          time: t.hoursAllocated ? String(t.hoursAllocated) : "0",
          devName: t.assignedTo,
          status: t.status,
          projectName: t.projectName,
          comments: `${t.status} - ${t.startDate} to ${t.endDate}`
        }));
        setTasks(mapped);
      }
    } catch (e) {
      console.error("Failed to fetch tasks", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("http://localhost:8000/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskName: formData.task || "",
          assignedTo: formData.devName || "",
          hoursAllocated: parseFloat(formData.time || "0"),
          status: "Not Started", 
          startDate: new Date().toISOString().split('T')[0],
          endDate: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0] // default +7 days
        })
      });
      if (res.ok) {
        await fetchTasks();
      }
    } catch (e) {
      console.error(e);
    }
    setFormData({ task: "", taskDescription: "", time: "", devName: "", comments: "" });
    setIsAddOpen(false);
  };

  const handleDeleteTask = async (idx: number, taskId?: number) => {
    if (taskId) {
      try {
        await fetch(`http://localhost:8000/api/tasks/${taskId}`, { method: "DELETE" });
      } catch (e) {
        console.error("Failed to delete from DB", e);
      }
    }
    setTasks(prev => prev.filter((_, i) => i !== idx));
  };

  const handleFileUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;

      setLoading(true);
      try {
        const file = files[0];
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data, { type: "array" });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Output raw data rows to process dynamically
        const rawData = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet);
        
        const extractedTasks: TaskCardData[] = rawData.map(row => {
          // Normalize keys for case-insensitive lookup and trim spaces
          const normalizedRow: Record<string, any> = {};
          const originalKeys: Record<string, string> = {};
          
          Object.keys(row).forEach(key => {
            const lowerKey = key.trim().toLowerCase();
            normalizedRow[lowerKey] = row[key];
            originalKeys[lowerKey] = key.trim();
          });

          const taskKeys = ["task", "task name"];
          const descKeys = ["task description", "description", "desc"];
          const timeKeys = ["time", "duration", "hours"];
          const devKeys = ["dev name", "developer name", "developer", "dev", "name"];
          const commentKeys = ["comments", "comment", "notes"];

          const task = taskKeys.reduce((acc, k) => acc || normalizedRow[k], undefined);
          const taskDescription = descKeys.reduce((acc, k) => acc || normalizedRow[k], undefined);
          const time = timeKeys.reduce((acc, k) => acc || normalizedRow[k], undefined);
          const devName = devKeys.reduce((acc, k) => acc || normalizedRow[k], undefined);
          const comments = commentKeys.reduce((acc, k) => acc || normalizedRow[k], undefined);

          const coreKeysSet = new Set([...taskKeys, ...descKeys, ...timeKeys, ...devKeys, ...commentKeys]);
          const additionalData: Record<string, any> = {};
          
          Object.keys(normalizedRow).forEach(k => {
            if (!coreKeysSet.has(k)) {
              additionalData[originalKeys[k]] = normalizedRow[k];
            }
          });

          return {
            task,
            taskDescription,
            time,
            devName,
            comments,
            additionalData: Object.keys(additionalData).length > 0 ? additionalData : undefined
          };
        }).filter(item => 
          item.task || item.taskDescription || item.time || item.devName || item.comments
        ); // Keep only rows that have at least one of these columns

        setTasks(extractedTasks);
      } catch (err) {
        console.error("Error parsing task excel:", err);
      } finally {
        setLoading(false);
        e.target.value = ""; // Reset input
      }
    },
    []
  );

  return (
    <div className="space-y-6 animate-in fade-in">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6 bg-card border border-border/60 rounded-2xl shadow-sm">
        <div>
          <h2 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-primary/60">
            Global Task Database
          </h2>
          <p className="text-muted-foreground mt-1">Manage all tasks sourced from the database or upload dynamically.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="flex items-center gap-2 px-6 py-6 h-auto rounded-xl font-bold">
                <Plus className="h-4 w-4" />
                Add Task
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md rounded-3xl p-8">
              <DialogHeader>
                <DialogTitle className="text-2xl font-black text-foreground">New Task</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleManualAdd} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="taskName">Task Name</Label>
                  <Input id="taskName" required placeholder="e.g. Database Migration" value={formData.task} onChange={e => setFormData({...formData, task: e.target.value})} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="devName">Developer</Label>
                    <Select value={formData.devName} onValueChange={val => setFormData({...formData, devName: val})}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select Developer" />
                      </SelectTrigger>
                      <SelectContent>
                        {users.map(u => (
                          <SelectItem key={u.name} value={u.name}>{u.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="time">Time</Label>
                    <Input id="time" placeholder="e.g. 4 Hours" value={formData.time} onChange={e => setFormData({...formData, time: e.target.value})} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="desc">Description</Label>
                  <Textarea id="desc" placeholder="Details regarding the task..." value={formData.taskDescription} onChange={e => setFormData({...formData, taskDescription: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="comments">Comments</Label>
                  <Input id="comments" placeholder="Any additional notes..." value={formData.comments} onChange={e => setFormData({...formData, comments: e.target.value})} />
                </div>
                <DialogFooter className="pt-4">
                  <Button type="submit" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-6 rounded-xl font-bold shadow-md">Confirm & Add Task</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          <label className="cursor-pointer cursor-allowed">
            <input
              type="file"
              accept=".xlsx, .xls, .csv"
              className="hidden"
              onChange={handleFileUpload}
            />
            <div className="flex items-center gap-2 px-6 py-3 h-12 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-all shadow-md font-bold text-sm">
              <Upload className="h-4 w-4" />
              {loading ? "Processing..." : "Upload Task Sheet"}
            </div>
          </label>
        </div>
      </div>

      {tasks.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tasks.map((task, idx) => (
            <div key={idx} className="group flex flex-col p-5 bg-card/50 backdrop-blur-sm border border-border/60 hover:border-primary/40 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300">
              <div className="flex flex-col gap-4 h-full relative overflow-hidden">
                {/* Delete button — visible on card hover */}
                <button
                  onClick={(e) => { e.stopPropagation(); handleDeleteTask(idx, task.id); }}
                  className="absolute top-0 right-0 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 text-muted-foreground hover:text-destructive hover:bg-destructive/10 z-10"
                  title="Delete task"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                {/* STRICT SINGLE LINE HEADER */}
                <div className="flex flex-nowrap items-center gap-2 w-full overflow-hidden">
                  {task.task && (
                    <div 
                      className={`inline-flex items-center gap-2 shrink-0 ${task.additionalData ? 'cursor-pointer hover:opacity-70 transition-opacity' : ''}`}
                      onClick={() => task.additionalData && setSelectedTaskDetails(task)}
                    >
                      <div className="p-1.5 rounded-md bg-primary/10">
                        <FileText className="h-4 w-4 text-primary" />
                      </div>
                      <span className={`font-black text-lg text-foreground whitespace-nowrap truncate max-w-[150px] ${task.additionalData ? 'hover:underline' : ''}`}>{task.task}</span>
                    </div>
                  )}
                  {task.time && (
                    <div className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground bg-muted/50 px-2.5 py-1 rounded-md h-fit shrink-0">
                      <Clock className="h-3.5 w-3.5" />
                      <span className="whitespace-nowrap">{task.time}{/^\d+$/.test(task.time) ? " Hrs" : ""}</span>
                    </div>
                  )}
                  {task.devName && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary/90 bg-primary/5 px-2.5 py-1 rounded-md border border-primary/10 h-fit shrink-0">
                      <User className="h-3 w-3 text-primary/70 shrink-0" />
                      <span className="whitespace-nowrap">{task.devName}</span>
                    </div>
                  )}
                  {task.comments && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700/80 dark:text-blue-300/80 bg-blue-500/5 px-2.5 py-1 rounded-md border border-blue-500/10 h-fit flex-1 min-w-0">
                      <MessageSquare className="h-3 w-3 text-blue-500 shrink-0" />
                      <span className="truncate">{task.comments}</span>
                    </div>
                  )}
                </div>

                {task.taskDescription && (
                  <div className="text-sm text-foreground/80 leading-relaxed bg-muted/20 p-4 rounded-xl border border-border/40 mt-auto flex-1">
                    {task.taskDescription}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 px-4 border-2 border-dashed border-border/60 rounded-3xl bg-muted/10">
          <div className="h-16 w-16 mx-auto mb-4 bg-primary/10 rounded-full flex items-center justify-center">
            <FileText className="h-8 w-8 text-primary/60" />
          </div>
          <h3 className="text-lg font-bold">No tasks compiled yet</h3>
          <p className="text-muted-foreground max-w-sm mx-auto mt-2">
            Upload an Excel file containing columns like Task, Task Description, Time, Dev Name, or Comments to see them as cards here.
          </p>
        </div>
      )}

      {/* ADDITIONAL DATA PIPELINE MODAL */}
      <Dialog open={!!selectedTaskDetails} onOpenChange={(open) => !open && setSelectedTaskDetails(null)}>
        <DialogContent className="sm:max-w-lg rounded-3xl p-8 border border-border shadow-2xl">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-2xl font-black text-foreground flex items-center gap-3">
              <FileText className="h-6 w-6 text-primary" />
              {selectedTaskDetails?.task || "Task Details"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
            {selectedTaskDetails?.additionalData && Object.entries(selectedTaskDetails.additionalData).length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Object.entries(selectedTaskDetails.additionalData).map(([key, value]) => (
                  <div key={key} className="bg-muted/30 border border-border/60 p-4 rounded-xl shadow-sm hover:border-primary/30 transition-colors">
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">{key}</p>
                    <p className="text-sm font-bold text-foreground break-words">{String(value)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 text-muted-foreground bg-muted/10 rounded-2xl border border-dashed border-border">
                <FileText className="h-8 w-8 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-bold">No extended data available</p>
                <p className="text-xs mt-1">This task does not contain any additional unmapped columns.</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
