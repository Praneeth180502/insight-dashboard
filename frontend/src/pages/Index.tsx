import { useState, useCallback, useEffect } from "react";
import { Upload, Zap, Plus, X, RefreshCw } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { parseExcelFile, mergeDashboardData, type DashboardData, type ProjectMetrics } from "@/lib/parseExcel";
import KpiCards from "@/components/KpiCards";
import UserView from "@/components/UserView";
import ProjectView from "@/components/ProjectView";
import JsonView from "@/components/JsonView";
import DashboardCharts from "@/components/DashboardCharts";
import NotificationCenter from "@/components/NotificationCenter";
import { useToast } from "@/hooks/use-toast";
import TaskView from "@/components/TaskView";

const INITIAL_DATA: DashboardData = {
  users: [],
  projects: [],
  projectNames: [],
  totalEmployees: 0,
  totalAvailability: 0,
  totalAllocation: 0,
  projectCount: 0,
  rawRows: [],
};

export default function Index() {
  const [data, setData] = useState<DashboardData>(INITIAL_DATA);
  const [originalData, setOriginalData] = useState<DashboardData>(INITIAL_DATA);
  const [loading, setLoading] = useState(false);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("user");
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [authenticatedUser, setAuthenticatedUser] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [isAddProjectOpen, setIsAddProjectOpen] = useState(false);

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    setSelectedUser(null);
    setSelectedProject(null);
  };

  const API_BASE = "";

  const handleSyncFromBackend = useCallback(async () => {
    setLoading(true);
    setErrorDetails(null);
    try {
      const res = await fetch(`${API_BASE}/api/dashboard`);
      if (!res.ok) throw new Error(`Server responded with ${res.status}`);
      const backendData = await res.json();
      if (backendData.error) throw new Error(backendData.error);

      // Merge with any existing local changes if present
      const incoming: DashboardData = {
        users: backendData.users || [],
        projects: backendData.projects || [],
        projectNames: backendData.projectNames || [],
        totalEmployees: backendData.totalEmployees || 0,
        totalAvailability: backendData.totalAvailability || 0,
        totalAllocation: backendData.totalAllocation || 0,
        projectCount: backendData.projectCount || 0,
        rawRows: backendData.rawRows || [],
      };

      if (data.users.length > 0 || data.projects.length > 0) {
        const merged = mergeDashboardData([incoming, data]);
        setData(merged);
        setOriginalData(merged);
      } else {
        setData(incoming);
        setOriginalData(incoming);
      }

      toast({ title: "Synced", description: `Loaded ${incoming.totalEmployees} employees and ${incoming.projectCount} projects from database.` });
    } catch (err: any) {
      setErrorDetails(err.message);
      toast({ title: "Sync Failed", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast, data]);


  const handleFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;

      setLoading(true);
      setErrorDetails(null);

      try {
        const parsedResults = await Promise.all(files.map(f => parseExcelFile(f)));
        const sourcesToMerge = data ? [data, ...parsedResults] : parsedResults;
        const merged = mergeDashboardData(sourcesToMerge);
        setData(merged);
        setOriginalData(merged);

        const fileNames = files.map(f => f.name).join(", ");
        toast({ title: "Success", description: `Added data for ${merged.totalEmployees} employees from: ${fileNames}` });
      } catch (err: any) {
        setErrorDetails(err.message);
        toast({ title: "Upload Failed", description: "See the error message below for details.", variant: "destructive" });
      } finally {
        setLoading(false);
        e.target.value = "";
      }
    },
    [toast, data]
  );

  const handleUpdateUserProject = useCallback((userName: string, projectName: string, hours: number) => {
    setData(prev => {
      // 1. Ensure project exists in global list
      let currentProjects = [...prev.projects];
      const projectExists = prev.projectNames.some(pn => pn.toLowerCase() === projectName.toLowerCase());
      
      if (!projectExists) {
        const newProj = {
          name: projectName,
          userCount: 0,
          totalAllocation: 0,
          users: [],
          metrics: { status: "New", sprint: "Sprint 1", estHours: 0, hoursBurned: 0 }
        };
        currentProjects = [newProj, ...currentProjects];
      }

      // 2. Ensure user exists in global list
      let currentUsers = [...prev.users];
      const userExists = prev.users.some(u => u.name.toLowerCase() === userName.toLowerCase());
      
      if (!userExists) {
        const newUser = {
          name: userName,
          designation: "Team Member",
          tech: "N/A",
          location: "Unknown",
          availability: 8,
          allocation: 0,
          projects: {},
          metrics: {}
        };
        currentUsers = [newUser, ...currentUsers];
      }

      // 3. Update user's individual allocation
      const finalUsers = currentUsers.map(u => {
        if (u.name.toLowerCase() === userName.toLowerCase()) {
          const updatedProjects = { ...u.projects, [projectName]: hours };
          const newAllocation = Object.values(updatedProjects).reduce((a, b) => a + Number(b), 0);
          return { ...u, projects: updatedProjects, allocation: newAllocation };
        }
        return u;
      });

      // 4. Update project's resource list
      const finalProjects = currentProjects.map(p => {
        if (p.name.toLowerCase() === projectName.toLowerCase()) {
          const existingUserIndex = p.users.findIndex(pu => pu.name.toLowerCase() === userName.toLowerCase());
          let updatedUsers = [...p.users];
          
          if (existingUserIndex > -1) {
            updatedUsers[existingUserIndex] = { ...updatedUsers[existingUserIndex], hours };
          } else {
            const userDetails = finalUsers.find(u => u.name.toLowerCase() === userName.toLowerCase());
            updatedUsers.push({
              name: userName, // Keep the casing provided
              designation: userDetails?.designation || "Team Member",
              hours
            });
          }
          
          const newTotalAllocation = updatedUsers.reduce((sum, u) => sum + u.hours, 0);
          return { 
            ...p, 
            users: updatedUsers, 
            totalAllocation: newTotalAllocation,
            userCount: updatedUsers.length,
            metrics: p.metrics ? { 
              ...p.metrics, 
              hoursBurned: (p.tasks && p.tasks.length > 0) ? p.metrics.hoursBurned : newTotalAllocation 
            } : undefined
          };
        }
        return p;
      });

      return { 
        ...prev, 
        users: finalUsers, 
        projects: finalProjects,
        projectNames: finalProjects.map(p => p.name),
        projectCount: finalProjects.length,
        totalEmployees: finalUsers.length,
        totalAvailability: finalUsers.reduce((sum, u) => sum + u.availability, 0),
        totalAllocation: finalUsers.reduce((sum, u) => sum + u.allocation, 0)
      };
    });
  }, []);

  const handleAddUser = useCallback((metadata: { name: string; designation?: string; tech?: string; location?: string }) => {
    setData(prev => {
      if (!prev) return prev;
      const existing = prev.users.find(u => u.name === metadata.name);
      
      if (existing) {
        // Update case
        return {
          ...prev,
          users: prev.users.map(u => {
            if (u.name === metadata.name) {
              return { ...u, designation: metadata.designation || u.designation, tech: metadata.tech || u.tech, location: metadata.location || u.location };
            }
            return u;
          }),
          projects: prev.projects.map(p => ({
            ...p,
            users: p.users.map(pu => {
              if (pu.name === metadata.name) {
                return { ...pu, designation: metadata.designation || pu.designation };
              }
              return pu;
            })
          }))
        };
      }
      
      const newUser = {
        name: metadata.name,
        designation: metadata.designation || "Team Member",
        tech: metadata.tech,
        location: metadata.location,
        availability: 8,
        allocation: 0,
        projects: {},
        metrics: {}
      };

      return {
        ...prev,
        users: [newUser, ...prev.users],
        totalEmployees: prev.totalEmployees + 1,
        totalAvailability: prev.totalAvailability + 8
      };
    });
    setSelectedUser(metadata.name);
    toast({ title: "Success", description: `${metadata.name} has been saved.` });
  }, [toast]);

  const handleDeleteUser = useCallback((name: string) => {
    setData(prev => {
      if (!prev) return prev;
      
      // Remove user from the users list
      const newUsers = prev.users.filter(u => u.name !== name);
      
      // Also remove them from any project team list
      const newProjects = prev.projects.map(p => {
        const pUsers = p.users.filter(pu => pu.name !== name);
        const newTotal = pUsers.reduce((sum, u) => sum + u.hours, 0);
        return { ...p, users: pUsers, userCount: pUsers.length, totalAllocation: newTotal };
      });

      return {
        ...prev,
        users: newUsers,
        projects: newProjects,
        totalEmployees: Math.max(0, prev.totalEmployees - 1),
        totalAllocation: newUsers.reduce((sum, u) => sum + u.allocation, 0)
      };
    });
    if (selectedUser === name) setSelectedUser(null);
    toast({ title: "User Removed", description: `${name} has been deleted from the dashboard.` });
  }, [selectedUser, toast]);

  const handleAddProject = useCallback((metadata: { 
    name: string; 
    description?: string; 
    techStack?: string; 
    startDate?: string; 
    endDate?: string;
    department?: string;
    owner?: string;
    businessUser?: string;
  }) => {
    setData(prev => {
      if (!prev) return prev;
      const existing = prev.projects.find(p => p.name === metadata.name);

      if (existing) {
        // Update case
        return {
          ...prev,
          projects: prev.projects.map(p => {
            if (p.name === metadata.name) {
              return { 
                ...p, 
                metrics: { 
                    ...p.metrics, 
                    description: metadata.description || p.metrics.description,
                    techStack: metadata.techStack || p.metrics.techStack,
                    startDate: metadata.startDate || p.metrics.startDate,
                    endDate: metadata.endDate || p.metrics.endDate,
                    department: metadata.department || p.metrics.department,
                    owner: metadata.owner || p.metrics.owner,
                    businessUser: metadata.businessUser || p.metrics.businessUser
                } 
              };
            }
            return p;
          })
        };
      }
      
      const newProject = {
        name: metadata.name,
        userCount: 0,
        totalAllocation: 0,
        users: [],
        metrics: {
          status: "New",
          sprint: "Sprint 1",
          estHours: 0,
          hoursBurned: 0,
          startDate: metadata.startDate,
          endDate: metadata.endDate,
          description: metadata.description,
          techStack: metadata.techStack,
          department: metadata.department,
          owner: metadata.owner,
          businessUser: metadata.businessUser
        }
      };

      return {
        ...prev,
        projects: [newProject, ...prev.projects],
        projectNames: [newProject.name, ...prev.projectNames],
        projectCount: prev.projectCount + 1
      };
    });
    setSelectedProject(metadata.name);
    toast({ title: "Success", description: `${metadata.name} has been saved.` });
  }, [toast]);

  const handleRenameUser = useCallback((oldName: string, newName: string) => {
    if (oldName === newName) return;
    setData(prev => {
      if (!prev) return prev;
      if (prev.users.find(u => u.name.toLowerCase() === newName.toLowerCase())) {
        toast({ title: "User exists", description: `${newName} is already in the list.`, variant: "destructive" });
        return prev;
      }

      // 1. Update global user list
      const newUsers = prev.users.map(u => {
        if (u.name === oldName) return { ...u, name: newName };
        return u;
      });

      // 2. Update all project resource lists
      const newProjects = prev.projects.map(p => ({
        ...p,
        users: p.users.map(pu => {
          if (pu.name === oldName) return { ...pu, name: newName };
          return pu;
        })
      }));

      return { ...prev, users: newUsers, projects: newProjects };
    });
    if (selectedUser === oldName) setSelectedUser(newName);
    if (authenticatedUser === oldName) setAuthenticatedUser(newName);
    toast({ title: "User Renamed", description: `${oldName} changed to ${newName}.` });
  }, [selectedUser, authenticatedUser, toast]);

  const handleRenameProject = useCallback((oldName: string, newName: string) => {
    if (oldName === newName) return;
    setData(prev => {
      if (!prev) return prev;
      if (prev.projects.find(p => p.name.toLowerCase() === newName.toLowerCase())) {
        toast({ title: "Project exists", description: `${newName} is already in the list.`, variant: "destructive" });
        return prev;
      }

      // 1. Update project global list
      const newProjects = prev.projects.map(p => {
        if (p.name === oldName) return { ...p, name: newName };
        return p;
      });

      // 2. Update user's project mappings
      const newUsers = prev.users.map(u => {
        if (u.projects[oldName] !== undefined) {
          const hours = u.projects[oldName];
          const updatedProjects = { ...u.projects };
          delete updatedProjects[oldName];
          updatedProjects[newName] = hours;
          return { ...u, projects: updatedProjects };
        }
        return u;
      });

      return { 
        ...prev, 
        projects: newProjects, 
        users: newUsers,
        projectNames: newProjects.map(p => p.name)
      };
    });
    if (selectedProject === oldName) setSelectedProject(newName);
    toast({ title: "Project Renamed", description: `${oldName} changed to ${newName}.` });
  }, [selectedProject, toast]);

  const handleUpdateProjectBasicData = useCallback((name: string, updates: Partial<ProjectMetrics>) => {
    setData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        projects: prev.projects.map(p => {
          if (p.name === name) {
            return { 
              ...p, 
              metrics: { ...p.metrics, ...updates } 
            };
          }
          return p;
        })
      };
    });
    toast({ title: "Project Updated", description: `${name}'s global details have been updated.` });
  }, [toast]);

  const handleUpdateUserBasicData = useCallback((name: string, updates: { designation?: string; tech?: string; location?: string }) => {
    setData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        users: prev.users.map(u => {
          if (u.name === name) {
            return { ...u, ...updates };
          }
          return u;
        }),
        projects: prev.projects.map(p => ({
          ...p,
          users: p.users.map(pu => {
            if (pu.name === name) {
              return { ...pu, designation: updates.designation || pu.designation };
            }
            return pu;
          })
        }))
      };
    });
    toast({ title: "User Updated", description: `${name}'s global details have been updated.` });
  }, [toast]);

  const handleUpdateProjectMetrics = useCallback((name: string, metrics: Partial<ProjectMetrics>) => {
    setData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        projects: prev.projects.map(p => {
          if (p.name === name) {
            return { ...p, metrics: { ...p.metrics, ...metrics } };
          }
          return p;
        })
      };
    });
    toast({ title: "Project Updated", description: `${name} details have been updated.` });
  }, [toast]);

  const handleUpdateUserMetrics = useCallback((name: string, metrics: Record<string, string | number>) => {
    setData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        users: prev.users.map(u => {
          if (u.name === name) {
            return { ...u, metrics };
          }
          return u;
        })
      };
    });
    toast({ title: "User KPIs Updated", description: `${name}'s dynamic KPIs have been updated.` });
  }, [toast]);

  const handleDeleteProject = useCallback((name: string) => {
    setData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        projects: prev.projects.filter(p => p.name !== name),
        projectCount: Math.max(0, prev.projectCount - 1)
      };
    });
    if (selectedProject === name) setSelectedProject(null);
    toast({ title: "Project Removed", description: `${name} has been deleted.` });
  }, [selectedProject, toast]);

  const handleDeleteUserFromProject = useCallback((projectName: string, userName: string) => {
    setData(prev => {
      if (!prev) return prev;
      
      // Update the project's user list
      const newProjects = prev.projects.map(p => {
        if (p.name === projectName) {
          const newUsers = p.users.filter(u => u.name !== userName);
          const newTotal = newUsers.reduce((sum, u) => sum + u.hours, 0);
          return { ...p, users: newUsers, userCount: newUsers.length, totalAllocation: newTotal };
        }
        return p;
      });

      // Update the user's project list
      const newUsers = prev.users.map(u => {
        if (u.name === userName) {
          const newProjMap = { ...u.projects };
          delete newProjMap[projectName];
          const newTotal = Object.values(newProjMap).reduce((sum, h) => sum + h, 0);
          return { ...u, projects: newProjMap, allocation: newTotal };
        }
        return u;
      });

      return { ...prev, projects: newProjects, users: newUsers };
    });
    toast({ title: "Member Removed", description: `${userName} was removed from ${projectName}.` });
  }, [toast]);

  const handleRemoveProjectFromUser = useCallback((userName: string, projectName: string) => {
    setData(prev => {
      if (!prev) return prev;
      
      // Update the user's project list
      const newUsers = prev.users.map(u => {
        if (u.name === userName) {
          const newProjMap = { ...u.projects };
          delete newProjMap[projectName];
          const newTotal = Object.values(newProjMap).reduce((sum, h) => sum + h, 0);
          return { ...u, projects: newProjMap, allocation: newTotal };
        }
        return u;
      });

      // Update the project's user list
      const newProjects = prev.projects.map(p => {
        if (p.name === projectName) {
          const newUsers = p.users.filter(u => u.name !== userName);
          const newTotal = newUsers.reduce((sum, u) => sum + u.hours, 0);
          return { ...p, users: newUsers, userCount: newUsers.length, totalAllocation: newTotal };
        }
        return p;
      });

      return { ...prev, users: newUsers, projects: newProjects };
    });
    toast({ title: "Project Removed", description: `${projectName} has been removed from your timesheet.` });
  }, [toast]);

  const handleResetData = useCallback(() => {
    if (originalData) {
      setData(originalData);
      toast({ title: "View Reset", description: "All changes reverted. Snapshot restored." });
      setSelectedUser(null);
      setSelectedProject(null);
    }
  }, [originalData, toast]);

  const handleSaveData = useCallback(() => {
    if (data) {
      setOriginalData(data);
    }
  }, [data]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background shadow-sm">
        <div className="container mx-auto px-4 h-24 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-primary rounded-2xl flex items-center justify-center shadow-lg shadow-primary/20 transition-transform hover:rotate-6">
              <Zap className="h-6 w-6 text-primary-foreground fill-current" />
            </div>
            <div className="flex flex-col">
              <h1 className="text-fluid-lg font-black text-foreground tracking-tighter leading-none">Project Governance Dashboard</h1>
              <p className="text-fluid-xs font-black uppercase tracking-widest text-muted-foreground mt-1.5 opacity-60">Corporate Governance Unit</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <NotificationCenter data={data} />
            <div className="h-8 w-px bg-border/60 mx-2 hidden sm:block" />
            <button
              onClick={handleSyncFromBackend}
              disabled={loading}
              className="hidden sm:flex items-center gap-2.5 px-6 py-3 rounded-2xl border border-primary/20 bg-primary/5 hover:bg-primary/10 transition-all text-xs font-black uppercase tracking-widest text-primary shadow-sm hover:shadow-md active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? "Syncing..." : "Sync Intelligence"}</span>
            </button>
            <label className="cursor-pointer">
              <input
                type="file"
                multiple
                accept=".xlsx, .xls, .csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, text/csv"
                className="hidden"
                onChange={handleFile}
              />
              <div className="hidden sm:flex items-center gap-2.5 px-5 py-3 rounded-2xl border border-border/40 bg-muted/30 hover:bg-muted/50 transition-all text-xs font-black uppercase tracking-widest text-muted-foreground shadow-sm hover:shadow-md active:scale-95">
                <Upload className="h-4 w-4" />
                <span>Upload File</span>
              </div>
            </label>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-8">
        {errorDetails && (
          <div className="bg-destructive/10 border border-destructive/20 rounded-[2rem] p-6 text-destructive text-sm animate-in fade-in slide-in-from-top-4 flex items-start gap-4">
            <div className="p-3 bg-destructive/10 rounded-2xl"><X className="h-5 w-5" /></div>
            <div className="flex-1">
              <p className="font-black uppercase tracking-widest mb-1">Architecture Sync Failed</p>
              <p className="font-medium opacity-90">{errorDetails}</p>
            </div>
          </div>
        )}

        {data.users.length === 0 && data.projects.length === 0 && (
          <div className="bg-primary/5 border border-primary/10 rounded-lg p-10 text-center flex flex-col items-center gap-4 animate-in fade-in">
             <div className="bg-primary/10 p-4 rounded-full">
               <Zap className="h-8 w-8 text-primary" />
             </div>
             <div>
               <h2 className="text-xl font-bold text-foreground">Welcome to Project Governance</h2>
               <p className="text-muted-foreground mt-1 max-w-lg">
                 Start by adding a team member in the <strong>User View</strong> or creating a project in the <strong>Project View</strong>. 
                 You can also upload your existing Excel tracking sheets using the button in the top right.
               </p>
             </div>
          </div>
        )}

        {(() => {
          let displayData = { ...data };
          if (activeTab === "user" && selectedUser) {
            const user = data.users.find(u => u.name === selectedUser);
            if (user) {
              displayData = {
                ...data,
                totalEmployees: 1,
                totalAvailability: user.availability,
                totalAllocation: user.allocation,
                projectCount: Object.keys(user.projects).length,
              };
            }
          } else if (activeTab === "project" && selectedProject) {
            const proj = data.projects.find(p => p.name === selectedProject);
            if (proj) {
              displayData = {
                ...data,
                totalEmployees: proj.userCount,
                totalAllocation: proj.totalAllocation,
                totalAvailability: proj.users.reduce((acc, u) => {
                  const fullUser = data.users.find(du => du.name === u.name);
                  return acc + (fullUser ? fullUser.availability : 0);
                }, 0),
                projectCount: 1,
              };
            }
          }

          return (
            <>
              <KpiCards data={displayData} />

              <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-8">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border/60 pb-2">
                  <TabsList className="bg-muted/50 h-auto p-1 gap-2 rounded-2xl border border-border/40">
                    <TabsTrigger 
                      value="user" 
                      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg rounded-xl px-8 py-2.5 transition-all font-bold text-sm"
                    >
                      User View
                    </TabsTrigger>
                    <TabsTrigger 
                      value="project" 
                      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg rounded-xl px-8 py-2.5 transition-all font-bold text-sm"
                    >
                      Project View
                    </TabsTrigger>
                    <TabsTrigger 
                      value="tasks" 
                      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg rounded-xl px-8 py-2.5 transition-all font-bold text-sm"
                    >
                      Task View
                    </TabsTrigger>
                  </TabsList>
                  
                  {activeTab === "user" ? (
                    <Button variant="default" className="w-full sm:w-auto gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20 px-8 py-6 rounded-2xl font-black transition-all hover:scale-[1.02] active:scale-95" onClick={() => setIsAddUserOpen(true)}>
                      <Plus className="h-5 w-5" /> New Member
                    </Button>
                  ) : activeTab === "project" ? (
                    <Button variant="default" className="w-full sm:w-auto gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20 px-8 py-6 rounded-2xl font-black transition-all hover:scale-[1.02] active:scale-95" onClick={() => setIsAddProjectOpen(true)}>
                      <Plus className="h-5 w-5" /> New Project
                    </Button>
                  ) : null}
                </div>

                <TabsContent value="user">
                  <UserView 
                    data={data} 
                    selectedUser={selectedUser} 
                    onSelectUser={setSelectedUser} 
                    authenticatedUser={authenticatedUser}
                    setAuthenticatedUser={setAuthenticatedUser}
                    isAddUserOpen={isAddUserOpen}
                    setIsAddUserOpen={setIsAddUserOpen}
                    onUpdateHours={(proj, hrs) => selectedUser && handleUpdateUserProject(selectedUser, proj, hrs)}
                    onUpdateProjectGlobal={(proj, updates) => handleUpdateProjectMetrics(proj, updates)}
                    onRenameUser={handleRenameUser}
                    onAddUser={handleAddUser}
                    onDeleteUserGlobal={handleDeleteUser}
                    onRemoveProject={handleRemoveProjectFromUser}
                    onResetData={handleResetData}
                    onSaveData={handleSaveData}
                    originalData={originalData}
                    onUpdateUserMetrics={handleUpdateUserMetrics}
                  />
                </TabsContent>
                <TabsContent value="project">
                  <ProjectView 
                    data={data} 
                    selectedProject={selectedProject} 
                    onSelectProject={setSelectedProject} 
                    isAddProjectOpen={isAddProjectOpen}
                    setIsAddProjectOpen={setIsAddProjectOpen}
                    onAddProject={handleAddProject}
                    onRenameProject={handleRenameProject}
                    onDeleteProject={handleDeleteProject}
                    onDeleteUser={handleDeleteUserFromProject}
                    onUpdateUserHours={(userName, hours) => selectedProject && handleUpdateUserProject(userName, selectedProject, hours)}
                    onUpdateUserGlobal={(userName, updates) => handleUpdateUserBasicData(userName, updates)}
                    onUpdateProjectMetrics={(metrics) => selectedProject && handleUpdateProjectMetrics(selectedProject, metrics)}
                  />
                </TabsContent>
                <TabsContent value="tasks">
                  <TaskView users={data.users} />
                </TabsContent>
              </Tabs>

              <DashboardCharts
                data={data}
                activeTab={activeTab}
                selectedUser={selectedUser}
                selectedProject={selectedProject}
                isUserAuthenticated={selectedUser === authenticatedUser}
              />
            </>
          );
        })()}
      </main>
    </div>
  );
}
