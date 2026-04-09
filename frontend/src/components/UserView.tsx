import { useState, useEffect } from "react";
import type { DashboardData, ProjectMetrics } from "@/lib/parseExcel";
import { Lock, Unlock, Calendar as CalendarIcon, Save, Plus, X, Trash2, Clock, Check, RotateCcw, Monitor, MapPin, Briefcase, BarChart4, Pencil, UserCheck, PieChart as PieIcon, Info } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { motion } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Props {
  data: DashboardData;
  selectedUser?: string | null;
  onSelectUser?: (name: string | null) => void;
  onUpdateHours?: (project: string, hours: number) => void;
  onAddUser?: (metadata: { name: string; designation?: string; tech?: string; location?: string }) => void;
  onDeleteUserGlobal?: (name: string) => void;
  onRemoveProject?: (userName: string, projectName: string) => void;
  onUpdateProjectGlobal?: (projectName: string, updates: Partial<ProjectMetrics>) => void;
  authenticatedUser: string | null;
  setAuthenticatedUser: (user: string | null) => void;
  onResetData?: () => void;
  onSaveData?: () => void;
  originalData?: DashboardData | null;
  onUpdateUserMetrics?: (userName: string, metrics: Record<string, string | number>) => void;
  onRenameUser?: (oldName: string, newName: string) => void;
  isAddUserOpen: boolean;
  setIsAddUserOpen: (open: boolean) => void;
}

export default function UserView({
  data,
  selectedUser,
  onSelectUser,
  onUpdateHours,
  onAddUser,
  onDeleteUserGlobal,
  onRemoveProject,
  onUpdateProjectGlobal,
  onRenameUser,
  authenticatedUser,
  setAuthenticatedUser,
  onResetData,
  onSaveData,
  originalData,
  onUpdateUserMetrics,
  isAddUserOpen,
  setIsAddUserOpen
}: Props) {
  const [isEditMode, setIsEditMode] = useState(false);
  const [originalNameTarget, setOriginalNameTarget] = useState("");
  const [userFormData, setUserFormData] = useState({
    name: "",
    designation: "",
    tech: "",
    location: ""
  });
  const [password, setPassword] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [fromTime, setFromTime] = useState("09:00");
  const [toTime, setFromTimeToTime] = useState("17:00");
  const setToTime = setFromTimeToTime;
  const [newProjects, setNewProjects] = useState<Array<{ id: number, name: string, hours: number }>>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | number | null>(null);
  const [editingValue, setEditingValue] = useState<string>("");
  const [initialValueBeforeEdit, setInitialValueBeforeEdit] = useState<number | null>(null);
  const [isRenamingUser, setIsRenamingUser] = useState(false);
  const [newNameValue, setNewNameValue] = useState("");
  const [isAddKpiOpen, setIsAddKpiOpen] = useState(false);
  const [newKpiName, setNewKpiName] = useState("");
  const [newKpiValue, setNewKpiValue] = useState("");
  const [editingMetric, setEditingMetric] = useState<string | null>(null);
  const [metricValue, setMetricValue] = useState<string>("");
  const [editingProjectName, setEditingProjectName] = useState<string>("");
  const [onlineStatuses, setOnlineStatuses] = useState<Record<string, boolean>>({});
  const { toast } = useToast();

  const handleRenameSubmit = () => {
    if (newNameValue && newNameValue !== selectedUser && onRenameUser) {
      onRenameUser(selectedUser!, newNameValue);
    }
    setIsRenamingUser(false);
  };

  useEffect(() => {
    if (selectedUser !== authenticatedUser) {
      setPassword("");
      setNewProjects([]);
      setActiveProjectId(null);
    }
  }, [selectedUser, authenticatedUser]);

  useEffect(() => {
    if (isAddUserOpen && !isEditMode) {
      setUserFormData({ name: "", designation: "", tech: "", location: "" });
    }
  }, [isAddUserOpen, isEditMode]);

  const calculateDuration = (from: string, to: string): number => {
    try {
      const [fH, fM] = from.split(':').map(Number);
      const [tH, tM] = to.split(':').map(Number);
      let durationMinutes = (tH * 60 + tM) - (fH * 60 + fM);
      if (durationMinutes < 0) durationMinutes += 24 * 60;
      return Math.round((durationMinutes / 60) * 10) / 10;
    } catch {
      return 0;
    }
  };

  const onUpdateFromTimeline = (from: string, to: string) => {
    if (activeProjectId) {
      const duration = calculateDuration(from, to);
      setEditingValue(duration.toString());
      if (typeof activeProjectId === 'string' && onUpdateHours) {
        onUpdateHours(activeProjectId, duration);
      }
    }
  };

  useEffect(() => {
    if (activeProjectId && data.users) {
      const user = data.users.find(u => u.name === selectedUser);
      if (user) {
        const val = typeof activeProjectId === 'string'
          ? (user.projects[activeProjectId] || 0)
          : (newProjects.find(p => p.id === activeProjectId)?.hours || 0);
        setEditingValue(val.toString());
        setInitialValueBeforeEdit(val);
      }
    } else {
      setEditingValue("");
    }
  }, [activeProjectId, selectedUser]);

  const handleAddUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userFormData.name) return;
    if (isEditMode && originalNameTarget && userFormData.name !== originalNameTarget) {
      if (onRenameUser) onRenameUser(originalNameTarget, userFormData.name);
    }
    if (onAddUser) {
      onAddUser(userFormData);
      setIsAddUserOpen(false);
    }
    setIsEditMode(false);
    setUserFormData({ name: "", designation: "", tech: "", location: "" });
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length > 0) {
      setAuthenticatedUser(selectedUser!);
      toast({ title: "Authenticated", description: `Welcome back, ${selectedUser}.` });
    }
  };

  const handleUpdateHours = (proj: string, val: string) => {
    const hours = Number(val);
    if (!isNaN(hours) && onUpdateHours) {
      onUpdateHours(proj, hours);
    }
  };

  const handleSaveTimesheet = () => {
    if (onSaveData) onSaveData();
    toast({ title: "Timesheet Saved", description: `Your hours have been securely updated.`, variant: "default" });
  };

  const handleCommitSave = (projId: string | number) => {
    const hours = Number(editingValue);
    if (isNaN(hours)) return;
    if (typeof projId === 'string') {
      if (onUpdateHours) onUpdateHours(projId, hours);
    } else {
      setNewProjects(prev => prev.map(p => p.id === projId ? { ...p, hours } : p));
    }
    toast({ title: "Saved", description: `Hours for your project have been updated.` });
  };

  const handleCancelEdit = () => {
    if (activeProjectId && initialValueBeforeEdit !== null) {
      if (typeof activeProjectId === 'string' && onUpdateHours) {
        onUpdateHours(activeProjectId, initialValueBeforeEdit);
      }
      setActiveProjectId(null);
      setEditingValue("");
      setInitialValueBeforeEdit(null);
    }
  };

  return (
    <div className="space-y-6">
      <Dialog open={isAddUserOpen} onOpenChange={(open) => { setIsAddUserOpen(open); if (!open) setIsEditMode(false); }}>
        <DialogContent className="sm:max-w-md rounded-3xl p-8">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black text-foreground">
              {isEditMode ? `Edit ${userFormData.name}` : "Create New Member"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddUserSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-sm font-bold">Full Name <span className="text-destructive">*</span></Label>
              <Input id="name" required placeholder="e.g. John Doe" value={userFormData.name} onChange={(e) => setUserFormData({ ...userFormData, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="usr-role">Role <span className="text-destructive">*</span></Label>
              <Select
                value={userFormData.designation}
                onValueChange={(val) => setUserFormData({ ...userFormData, designation: val })}
              >
                <SelectTrigger className="w-full text-left font-medium">
                  <SelectValue placeholder="Select Designation" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Ai Engineer">Ai Engineer</SelectItem>
                  <SelectItem value="Full stack developer">Full stack developer</SelectItem>
                  <SelectItem value="RPA developer">RPA developer</SelectItem>
                  <SelectItem value="Data Engineer">Data Engineer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="usr-tech">Tech Stack</Label>
                <Input id="usr-tech" required placeholder="e.g. React" value={userFormData.tech} onChange={e => setUserFormData({ ...userFormData, tech: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="usr-loc">Location</Label>
                <Input id="usr-loc" required placeholder="e.g. Remote" value={userFormData.location} onChange={e => setUserFormData({ ...userFormData, location: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-4 rounded-xl font-black shadow-md">{isEditMode ? "Save Changes" : "Confirm & Create Member"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
        {data.users.map((u) => {
          const isSelected = selectedUser === u.name;
          const totalHrs = (data.rawRows || []).filter(row => row.name === u.name).reduce((sum, row) => sum + (Number(row.hours) || 0), 0);
          return (
            <div
              key={u.name}
              className={`group flex items-center justify-between rounded-xl border p-2.5 cursor-pointer transition-all duration-300 hover:shadow-md ${isSelected ? 'bg-primary text-primary-foreground border-primary shadow-lg' : 'bg-card text-foreground border-border hover:border-primary/40 hover:bg-muted/50'}`}
              onClick={() => onSelectUser && onSelectUser(isSelected ? null : u.name)}
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div className={`p-2 rounded-lg shrink-0 ${isSelected ? 'bg-white/20' : 'bg-primary/5 text-primary'}`}><UserCheck className="h-4 w-4" /></div>
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-fluid-xs tracking-tight truncate">{u.name}</span>
                  <span className={`text-[8px] uppercase font-black tracking-widest truncate ${isSelected ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{u.designation || "Member"}</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 ml-2">
                <div className={`px-2 py-0.5 rounded-full text-[9px] font-black ${isSelected ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'}`}>{totalHrs}h</div>
                <button onClick={(e) => { e.stopPropagation(); if (onDeleteUserGlobal) onDeleteUserGlobal(u.name); }} className={`p-1.5 rounded-full transition-opacity ${isSelected ? 'hover:bg-white/20 text-white' : 'text-muted-foreground hover:bg-destructive/10 hover:text-destructive opacity-0 group-hover:opacity-100'}`}><Trash2 className="h-3 w-3" /></button>
              </div>
            </div>
          );
        })}
      </div>

      {selectedUser && data.users.filter(u => u.name === selectedUser).map(u => {
        const allProjectNames = Object.keys(u.projects);
        const baseAllocation = Object.entries(u.projects).reduce((sum, [projName, hours]) => projName === activeProjectId ? sum : sum + hours, 0);
        const currentTotalAllocation = baseAllocation + (Number(editingValue) || 0) + newProjects.reduce((sum, np) => sum + (np.hours || 0), 0);

        return (
          <div key={u.name} className="mt-8 animate-in fade-in slide-in-from-bottom-6 duration-500">
            <div className="rounded-3xl border border-border/60 bg-card shadow-2xl overflow-hidden">
              <div className="bg-muted/30 px-8 py-8 border-b border-border/40">
                <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
                  <h4 className="text-fluid-xs font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2"><div className="h-1 w-3 bg-primary rounded-full" />Member DNA</h4>
                  {authenticatedUser === u.name && (
                    <div className="flex items-center gap-4 bg-background px-4 py-2 rounded-2xl border border-border/60 shadow-sm">
                      <div className="flex flex-col text-right">
                        <span className="text-fluid-xs font-black uppercase text-muted-foreground tracking-widest leading-none">Utilization</span>
                        <span className={`text-fluid-sm font-black ${currentTotalAllocation > 8 ? 'text-destructive' : 'text-primary'}`}>{currentTotalAllocation.toFixed(1)} / 8.0 hrs</span>
                      </div>
                      <Button size="sm" onClick={() => setNewProjects(prev => [...prev, { id: Date.now(), name: "", hours: 0 }])} className="rounded-xl h-10 w-10 p-0 bg-primary/10 text-primary hover:bg-primary hover:text-white transition-all"><Plus className="h-5 w-5" /></Button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <KpiItem
                    label="Designation"
                    value={u.designation}
                    icon={<Briefcase className="h-4 w-4" />}
                    color="indigo"
                    onEdit={() => { setEditingMetric('designation'); setMetricValue(u.designation || ""); }}
                    isEditing={editingMetric === 'designation'}
                    metricValue={metricValue}
                    setMetricValue={setMetricValue}
                    onSave={() => { if (onAddUser) onAddUser({ ...u, designation: metricValue }); setEditingMetric(null); }}
                    isSelect={true}
                    options={[
                      "Ai Engineer",
                      "Full stack developer",
                      "RPA developer",
                      "Data Engineer"
                    ]}
                  />
                  <KpiItem label="Technology" value={u.tech} icon={<Monitor className="h-4 w-4" />} color="sky" onEdit={() => { setEditingMetric('tech'); setMetricValue(u.tech || ""); }} isEditing={editingMetric === 'tech'} metricValue={metricValue} setMetricValue={setMetricValue} onSave={() => { if (onAddUser) onAddUser({ ...u, tech: metricValue }); setEditingMetric(null); }} />
                  <KpiItem label="Location" value={u.location} icon={<MapPin className="h-4 w-4" />} color="slate" onEdit={() => { setEditingMetric('location'); setMetricValue(u.location || ""); }} isEditing={editingMetric === 'location'} metricValue={metricValue} setMetricValue={setMetricValue} onSave={() => { if (onAddUser) onAddUser({ ...u, location: metricValue }); setEditingMetric(null); }} />
                  {u.metrics && Object.entries(u.metrics).map(([key, value]) => (
                    <motion.div
                      key={key}
                      whileHover={{ scale: 1.05, boxShadow: "0px 10px 20px rgba(0,0,0,0.1)", y: -2 }}
                      transition={{ type: "spring", stiffness: 300, damping: 20 }}
                      className="bg-card border border-border rounded-lg p-3 flex items-center gap-3 relative transition-colors shadow-md group"
                    >
                      <div className="bg-primary/10 rounded-full p-2 shrink-0"><BarChart4 className="h-4 w-4 text-primary" /></div>
                      <div className="flex-1 overflow-hidden">
                        <p className="text-fluid-xs font-bold uppercase text-muted-foreground tracking-wider">{key}</p>
                        {editingMetric === key ? (
                          <input autoFocus className="bg-transparent border-b border-primary outline-none w-full font-black text-xs text-foreground" value={metricValue} onChange={e => setMetricValue(e.target.value)} onBlur={() => { if (onUpdateUserMetrics) onUpdateUserMetrics(u.name, { ...u.metrics, [key]: metricValue }); setEditingMetric(null); }} onKeyDown={e => { if (e.key === 'Enter') { if (onUpdateUserMetrics) onUpdateUserMetrics(u.name, { ...u.metrics, [key]: metricValue }); setEditingMetric(null); } }} />
                        ) : (
                          <p className="text-fluid-sm font-black text-foreground cursor-pointer hover:underline truncate" onClick={() => { setEditingMetric(key); setMetricValue(String(value)); }}>{String(value)}</p>
                        )}
                      </div>
                      <button onClick={() => { if (confirm(`Remove ${key}?`)) { const nM = { ...u.metrics }; delete nM[key]; onUpdateUserMetrics?.(u.name, nM); } }} className="absolute top-1 right-1 p-1 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive"><X className="h-3 w-3" /></button>
                    </motion.div>
                  ))}
                  <Dialog open={isAddKpiOpen} onOpenChange={setIsAddKpiOpen}>
                    <DialogTrigger asChild><button className="border-2 border-dashed border-muted-foreground/20 rounded-2xl p-4 flex flex-col items-center justify-center gap-1.5 transition-all hover:bg-primary/5 hover:border-primary/30 group min-h-[80px]"><Plus className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" /><span className="text-fluid-xs font-black uppercase text-muted-foreground group-hover:text-primary">Add KPI</span></button></DialogTrigger>
                    <DialogContent className="sm:max-w-md rounded-3xl p-8 shadow-2xl">
                      <DialogHeader><DialogTitle className="text-2xl font-black">New User KPI</DialogTitle></DialogHeader>
                      <div className="space-y-4 pt-4">
                        <Input placeholder="Metric Name" value={newKpiName} onChange={e => setNewKpiName(e.target.value)} />
                        <Input placeholder="Value" value={newKpiValue} onChange={e => setNewKpiValue(e.target.value)} />
                        <Button className="w-full font-black py-6 rounded-xl" onClick={() => { onUpdateUserMetrics?.(u.name, { ...(u.metrics || {}), [newKpiName]: newKpiValue }); setNewKpiName(""); setNewKpiValue(""); setIsAddKpiOpen(false); }}>Add Metric</Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              </div>

              {authenticatedUser !== u.name ? (
                <div className="p-20 text-center bg-card flex flex-col items-center">
                  <div className="bg-primary/10 p-6 rounded-3xl mb-6"><Lock className="h-12 w-12 text-primary" /></div>
                  <h3 className="text-fluid-xl font-black mb-2">Restricted Access</h3>
                  <p className="text-fluid-sm text-muted-foreground mb-8 max-w-sm">Please authenticate to manage timesheets for {u.name}.</p>
                  <form onSubmit={handleLogin} className="flex gap-4 w-full max-w-sm">
                    <Input type="password" placeholder="Passcode" value={password} onChange={e => setPassword(e.target.value)} className="py-6 rounded-xl shadow-inner" />
                    <Button type="submit" className="px-8 font-black rounded-xl text-fluid-sm">Unlock</Button>
                  </form>
                </div>
              ) : (
                <div className="divide-y divide-border bg-card">
                  <div className="bg-muted/20 px-8 py-6 flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-6">
                      <div className="flex flex-col">
                        <h2 className="text-fluid-xl font-black tracking-tighter flex items-center gap-3">
                          {isRenamingUser ? <Input autoFocus className="text-fluid-xl font-black border-none bg-transparent" value={newNameValue} onChange={e => setNewNameValue(e.target.value)} onBlur={handleRenameSubmit} onKeyDown={e => e.key === 'Enter' && handleRenameSubmit()} /> : <>{u.name}<button onClick={() => { setIsRenamingUser(true); setNewNameValue(u.name); }} className="p-2 hover:bg-muted rounded-xl transition-all opacity-40 hover:opacity-100"><Pencil className="h-6 w-6" /></button></>}
                        </h2>
                        <div className="flex items-center gap-3 mt-1.5">
                          <span className="text-fluid-xs font-black uppercase text-primary tracking-widest bg-primary/10 px-3 py-1 rounded-lg">{u.designation}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="flex flex-col gap-1.5"><span className="text-fluid-xs font-black uppercase text-muted-foreground">Timesheet Date</span><Input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="rounded-xl border-border/60 text-fluid-sm" /></div>
                      <div className="flex flex-col gap-1.5"><span className="text-fluid-xs font-black uppercase text-muted-foreground">Work Hours</span><div className="flex items-center gap-2 font-black text-muted-foreground"><Input type="time" value={fromTime} onChange={e => { setFromTime(e.target.value); onUpdateFromTimeline(e.target.value, toTime); }} className="rounded-xl text-fluid-sm" /><span>→</span><Input type="time" value={toTime} onChange={e => { setFromTimeToTime(e.target.value); onUpdateFromTimeline(fromTime, e.target.value); }} className="rounded-xl text-fluid-sm" /></div></div>
                    </div>
                  </div>

                  <div className="divide-y divide-border">
                    {allProjectNames.map((proj, i) => {
                      const isActive = activeProjectId === proj;
                      return (
                        <div key={i} className={`group px-8 py-6 flex items-center justify-between transition-all border-l-8 ${isActive ? 'bg-primary/5 border-l-primary' : 'border-l-transparent hover:bg-muted/30'}`} onClick={() => setActiveProjectId(proj)}>
                          <div className="flex items-center gap-4">
                            <button onClick={(e) => { e.stopPropagation(); onRemoveProject?.(u.name, proj); }} className="opacity-0 group-hover:opacity-100 p-2 hover:bg-destructive/10 text-destructive rounded-xl transition-all"><Trash2 className="h-5 w-5" /></button>
                            <div className="flex flex-col">
                              {isActive ? (
                                <div className="flex items-center gap-2">
                                  <Select
                                    value={editingProjectName || proj}
                                    onValueChange={(val) => {
                                      setEditingProjectName(val);
                                      // If we want to immediately swap the project:
                                      if (onRemoveProject && onUpdateHours && val !== proj) {
                                        const hrs = u.projects[proj];
                                        onRemoveProject(u.name, proj);
                                        onUpdateHours(val, hrs);
                                        setActiveProjectId(val);
                                        setEditingProjectName("");
                                      }
                                    }}
                                  >
                                    <SelectTrigger className="h-8 border-none p-0 bg-transparent text-primary font-black shadow-none focus:ring-0">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {data.projectNames.map(pn => (
                                        <SelectItem key={pn} value={pn}>{pn}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                              ) : (
                                <p className="text-fluid-sm font-black text-foreground">{proj}</p>
                              )}
                              <span className="text-fluid-xs font-black uppercase text-muted-foreground">Direct Assignment</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <Input type="number" className="w-32 py-6 text-center text-fluid-sm font-black rounded-xl" value={isActive ? editingValue : u.projects[proj]} onChange={e => isActive ? setEditingValue(e.target.value) : handleUpdateHours(proj, e.target.value)} />
                            {isActive && <div className="flex items-center gap-2"><Button size="sm" className="h-12 w-12 rounded-xl" onClick={() => handleCommitSave(proj)}><Check /></Button><Button size="sm" variant="outline" className="h-12 w-12 rounded-xl" onClick={() => handleCancelEdit()}><X /></Button></div>}
                          </div>
                        </div>
                      );
                    })}
                    {newProjects.map((np, idx) => (
                      <div key={np.id} className="px-8 py-6 flex items-center justify-between bg-primary/5 border-l-8 border-l-primary/40">
                        <Select
                          value={np.name}
                          onValueChange={(val) => {
                            const n = [...newProjects];
                            n[idx].name = val;
                            setNewProjects(n);
                          }}
                        >
                          <SelectTrigger className="max-w-md font-bold py-6 rounded-xl text-fluid-sm bg-white">
                            <SelectValue placeholder="Select Project..." />
                          </SelectTrigger>
                          <SelectContent>
                            {data.projectNames.map(pn => (
                              <SelectItem key={pn} value={pn}>{pn}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <div className="flex items-center gap-4">
                          <Input type="number" value={np.hours} onChange={e => { const n = [...newProjects]; n[idx].hours = Number(e.target.value); setNewProjects(n); }} className="w-32 py-6 text-center text-fluid-sm font-black rounded-xl" />
                          <Button className="h-12 w-12 rounded-xl" onClick={() => { onUpdateHours?.(np.name, np.hours); setNewProjects(prev => prev.filter(p => p.id !== np.id)); }}><Save /></Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-8 bg-muted/20 flex justify-between items-center">
                    <p className="text-fluid-xs font-black text-muted-foreground uppercase text-center sm:text-left">Data syncs to global pool instantly</p>
                    <div className="flex gap-4"><Button variant="outline" className="font-black px-8 py-6 rounded-xl text-fluid-sm" onClick={() => onResetData?.()}>Reset</Button><Button className="font-black px-8 py-6 rounded-xl shadow-lg shadow-primary/20 text-fluid-sm" onClick={() => handleSaveTimesheet()}>Sync Final State</Button></div>
                  </div>

                  <div className="p-12 border-t border-border/60">
                    <div className="flex flex-col md:flex-row items-center gap-12 bg-muted/30 rounded-[2rem] p-12 border border-border/40">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-6"><div className="p-3 bg-primary/10 rounded-2xl"><PieIcon className="h-8 w-8 text-primary" /></div><h4 className="text-fluid-lg font-black uppercase tracking-tight">Workload Analytics</h4></div>
                        <div className="grid grid-cols-2 gap-6">
                          <div className="bg-background rounded-2xl p-6 border shadow-sm">
                            <p className="text-fluid-xs font-black text-muted-foreground uppercase mb-1">Total Hrs</p>
                            <span className="text-fluid-xl font-black text-primary">{currentTotalAllocation.toFixed(1)}</span>
                          </div>
                          <div className="bg-background rounded-2xl p-5 border shadow-sm flex flex-col justify-center">
                            <p className="text-fluid-xs font-black text-muted-foreground uppercase mb-3">Status</p>
                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => setOnlineStatuses(prev => ({ ...prev, [u.name]: !(prev[u.name] ?? false) }))}
                                className={`relative inline-flex h-8 w-14 items-center rounded-full transition-all duration-300 ease-in-out ${(onlineStatuses[u.name] ?? false) ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-red-500/80 border border-border'}`}
                              >
                                <span className="sr-only">Toggle Online Status</span>
                                <span
                                  className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform duration-300 ease-in-out ${(onlineStatuses[u.name] ?? false) ? 'translate-x-[26px]' : 'translate-x-1'}`}
                                />
                              </button>
                              <span className={`text-fluid-sm font-black uppercase tracking-widest ${(onlineStatuses[u.name] ?? false) ? 'text-emerald-600' : 'text-red-500'}`}>{(onlineStatuses[u.name] ?? false) ? 'Online' : 'Offline'}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="w-full md:w-96 h-80">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={Object.entries(u.projects).filter(([_, h]) => h > 0).map(([n, h]) => ({ name: n, value: h }))} cx="50%" cy="50%" innerRadius={70} outerRadius={100} paddingAngle={8} dataKey="value" animationBegin={0}>
                              {Object.keys(u.projects).map((_, index) => (
                                <Cell
                                  key={index}
                                  fill={['#f97316', '#10b981', '#fb923c', '#34d399', '#ea580c', '#059669'][index % 6]}
                                  stroke="transparent"
                                />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{
                                borderRadius: '12px',
                                border: 'none',
                                boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                                background: 'hsl(var(--card))',
                                color: 'hsl(var(--card-foreground))'
                              }}
                              itemStyle={{ color: 'hsl(var(--card-foreground))' }}
                            />
                            <Legend verticalAlign="bottom" height={36} formatter={(v) => <span className="text-[10px] font-black uppercase text-muted-foreground ml-2">{v}</span>} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  {/* ── My Tasks ── */}
                  {(() => {
                    // Collect all tasks assigned to this user across all projects
                    const userTasks = (data.projects || []).flatMap(p =>
                      (p.tasks || []).filter(t =>
                        t.assignedTo && t.assignedTo.toLowerCase().trim() === u.name.toLowerCase().trim()
                      ).map(t => ({ ...t, projectName: t.projectName || p.name }))
                    );

                    if (userTasks.length === 0) return null;

                    const statusPriority: Record<string, number> = {
                      "Not Started": 1,
                      "In Progress": 2,
                      "Completed": 3,
                    };

                    const sortedTasks = [...userTasks].sort((a, b) => {
                      const pd = (statusPriority[a.status] || 99) - (statusPriority[b.status] || 99);
                      if (pd !== 0) return pd;
                      return new Date(a.startDate || 0).getTime() - new Date(b.startDate || 0).getTime();
                    });

                    const counts = {
                      notStarted: userTasks.filter(t => t.status === "Not Started").length,
                      inProgress: userTasks.filter(t => t.status === "In Progress").length,
                      completed:  userTasks.filter(t => t.status === "Completed").length,
                    };

                    return (
                      <div className="border-t border-border/60 p-8">
                        {/* Header */}
                        <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
                          <div className="flex items-center gap-3">
                            <div className="p-2.5 bg-primary/10 rounded-2xl">
                              <Clock className="h-5 w-5 text-primary" />
                            </div>
                            <div>
                              <h4 className="text-fluid-lg font-black uppercase tracking-tight">My Tasks</h4>
                              <p className="text-fluid-xs text-muted-foreground font-bold">{userTasks.length} total tasks across {new Set(userTasks.map(t => t.projectName)).size} projects</p>
                            </div>
                          </div>

                          {/* Status summary pills */}
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-[10px] font-black uppercase text-amber-600">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
                              {counts.notStarted} Todo
                            </span>
                            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-black uppercase text-emerald-600">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                              {counts.inProgress} In Progress
                            </span>
                            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-[10px] font-black uppercase text-blue-600">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block" />
                              {counts.completed} Done
                            </span>
                          </div>
                        </div>

                        {/* Task table */}
                        <div className="rounded-2xl border border-border overflow-hidden shadow-sm">
                          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
                            <table className="w-full text-left text-sm whitespace-nowrap">
                              <thead className="bg-muted text-muted-foreground uppercase font-black tracking-[0.18em] text-[9px] sticky top-0 z-10 shadow-sm">
                                <tr>
                                  <th className="px-5 py-3.5">Task</th>
                                  <th className="px-5 py-3.5">Project</th>
                                  <th className="px-5 py-3.5">Status</th>
                                  <th className="px-5 py-3.5">Priority</th>
                                  <th className="px-5 py-3.5">Timeline</th>
                                  <th className="px-5 py-3.5 text-right">Hrs</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border/40">
                                {sortedTasks.map((t, idx) => (
                                  <tr key={`${t.id}-${idx}`} className="hover:bg-muted/40 transition-colors group">
                                    {/* Task name */}
                                    <td className="px-5 py-3 font-bold text-foreground flex items-center gap-2 min-w-[160px]">
                                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                        t.status === "Completed"   ? "bg-blue-500" :
                                        t.status === "In Progress" ? "bg-emerald-500" :
                                                                     "bg-amber-400"
                                      }`} />
                                      <span className="truncate max-w-[160px]" title={t.taskName}>{t.taskName}</span>
                                    </td>

                                    {/* Project */}
                                    <td className="px-5 py-3 text-muted-foreground text-[11px] font-bold max-w-[130px]">
                                      <span className="truncate block" title={t.projectName}>{t.projectName}</span>
                                    </td>

                                    {/* Status badge */}
                                    <td className="px-5 py-3">
                                      <span className={`px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-wider border ${
                                        t.status === "Completed"
                                          ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                                          : t.status === "In Progress"
                                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                          : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                                      }`}>
                                        {t.status}
                                      </span>
                                    </td>

                                    {/* Priority */}
                                    <td className="px-5 py-3">
                                      {t.priority ? (
                                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                                          t.priority.toLowerCase() === "high"   ? "bg-red-500/10 text-red-600" :
                                          t.priority.toLowerCase() === "medium" ? "bg-orange-500/10 text-orange-600" :
                                                                                   "bg-slate-500/10 text-slate-500"
                                        }`}>
                                          {t.priority}
                                        </span>
                                      ) : (
                                        <span className="text-muted-foreground text-[10px]">—</span>
                                      )}
                                    </td>

                                    {/* Timeline */}
                                    <td className="px-5 py-3 text-[11px] font-bold text-muted-foreground whitespace-nowrap">
                                      {t.startDate && t.endDate ? (
                                        <>
                                          <span className="opacity-70">{t.startDate}</span>
                                          <span className="mx-1 text-border">→</span>
                                          <span className="opacity-70">{t.endDate}</span>
                                        </>
                                      ) : "—"}
                                    </td>

                                    {/* Hours */}
                                    <td className="px-5 py-3 text-right font-black text-emerald-600/90 dark:text-emerald-400">
                                      {t.hoursAllocated ? `${t.hoursAllocated}h` : "—"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function KpiItem({ label, value, icon, color, onEdit, isEditing, metricValue, setMetricValue, onSave, isSelect, options }: any) {
  const colorMap: any = {
    indigo: "bg-indigo-500/10 border-indigo-500/20 text-indigo-700 dark:text-indigo-300",
    sky: "bg-sky-500/10 border-sky-500/20 text-sky-700 dark:text-sky-300",
    slate: "bg-slate-500/10 border-slate-500/20 text-slate-700 dark:text-slate-300"
  };
  const parts = colorMap[color].split(' ');
  const textClasses = parts.filter((p: string) => p.startsWith('text-') || p.startsWith('dark:text-')).join(' ');
  const bgClasses = parts.filter((p: string) => p.startsWith('bg-') || p.startsWith('border-')).join(' ');

  return (
    <motion.div
      whileHover={{ scale: 1.05, boxShadow: "0px 10px 20px rgba(0,0,0,0.1)", y: -2 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      className={`group ${bgClasses} ${textClasses} border rounded-2xl p-4 flex items-center gap-4 relative transition-colors shadow-sm`}
    >
      <div className="bg-primary/10 p-3 rounded-xl shadow-lg shadow-black/5">{icon}</div>
      <div className="flex-1 overflow-hidden">
        <p className="text-fluid-xs font-black uppercase tracking-widest opacity-60 mb-0.5">{label}</p>
        {isEditing ? (
          isSelect ? (
            <Select
              defaultValue={metricValue}
              onValueChange={(val) => {
                setMetricValue(val);
                // Call onSave immediately since selection is final for dropdowns
                onSave();
              }}
              onOpenChange={(open) => { if (!open && !metricValue) onEdit(); }} // Fallback if they click away
            >
              <SelectTrigger className="bg-transparent border-current text-current font-black h-8 p-0 border-none focus:ring-0">
                <SelectValue placeholder={`Select ${label}`} />
              </SelectTrigger>
              <SelectContent>
                {options?.map((opt: string) => (
                  <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <input autoFocus className="bg-transparent border-b border-current outline-none w-full font-black text-fluid-sm" value={metricValue} onChange={e => setMetricValue(e.target.value)} onBlur={onSave} onKeyDown={e => e.key === 'Enter' && onSave()} />
          )
        ) : (
          <p className="text-fluid-sm font-black truncate cursor-pointer hover:underline" onClick={onEdit}>{value || "N/A"}</p>
        )}
      </div>
      <Pencil className="h-3 w-3 absolute top-3 right-3 opacity-0 group-hover:opacity-40" />
    </motion.div>
  );
}
