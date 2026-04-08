import { PieChart, Pie, Cell, Legend, Tooltip, ResponsiveContainer } from "recharts";
import type { DashboardData } from "@/lib/parseExcel";
import { Clock } from "lucide-react";

interface Props {
  data: DashboardData;
  selectedUser: string | null;
  selectedProject: string | null;
  activeTab: string;
  isUserAuthenticated: boolean;
}

const COLORS = ["#0A4A9B", "#16A34A", "#EA580C", "#7C3AED", "#DB2777"];

export default function DashboardCharts({ data, selectedUser, selectedProject, activeTab, isUserAuthenticated }: Props) {
  if (activeTab === 'user') {
    if (!selectedUser || !isUserAuthenticated) return null;

    const user = data.users.find(u => u.name === selectedUser);
    if (!user) return null;

    const chartData = Object.entries(user.projects)
      .map(([name, hours]) => ({ name, value: hours }))
      .filter(d => d.value > 0);

    if (chartData.length === 0) return null;

    return (
      <div className="flex justify-center mb-8">
        <div className="bg-card border border-border rounded-xl p-4 shadow-sm w-full max-w-lg">
          <h3 className="text-sm font-semibold mb-4 text-foreground text-center">Project Hours Distribution</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={65}
                  innerRadius={0}
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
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
                <Legend layout="horizontal" verticalAlign="bottom" align="center" wrapperStyle={{ fontSize: "12px" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'project') {
    if (!selectedProject) return null;

    const project = data.projects.find(p => p.name === selectedProject);
    if (!project || !project.metrics?.estHours) return null;

    const burned = project.metrics.hoursBurned !== undefined ? project.metrics.hoursBurned : (project.totalAllocation || 0);
    const remaining = Math.max(0, project.metrics.estHours - burned);
    
    const hoursData = [
      { name: 'Hours Burned', value: burned },
      { name: 'Hours Remaining', value: remaining }
    ];

    return (
      <div className="flex justify-center mb-10 animate-in fade-in zoom-in-95 duration-500">
        <div className="bg-card border border-border rounded-2xl p-6 shadow-xl w-full max-w-xl">
          <h3 className="text-sm font-black mb-6 text-foreground text-center uppercase tracking-widest flex items-center justify-center gap-2">
            <Clock className="h-4 w-4 text-primary" /> Project Hours: Burned vs Remaining
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={hoursData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={85}
                  innerRadius={55}
                  paddingAngle={5}
                >
                  <Cell fill="#16A34A" stroke="none" /> {/* Burned - Green */}
                  <Cell fill="#EA580C" stroke="none" /> {/* Remaining - Orange */}
                </Pie>
                <Tooltip 
                  formatter={(value: any, name: string) => {
                    const percent = Math.round((Number(value) / (project.metrics!.estHours || 1)) * 100);
                    return [`${value}h (${percent}%)`, name];
                  }}
                  contentStyle={{ 
                    borderRadius: '12px', 
                    border: 'none', 
                    boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                    background: 'hsl(var(--card))',
                    color: 'hsl(var(--card-foreground))'
                  }}
                  itemStyle={{ color: 'hsl(var(--card-foreground))' }}
                />
                <Legend layout="horizontal" verticalAlign="bottom" align="center" wrapperStyle={{ paddingTop: "20px", fontSize: "12px", fontWeight: "bold" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 flex justify-center gap-10 border-t pt-6">
             <div className="text-center">
                <p className="text-[10px] uppercase font-bold text-muted-foreground">Total Budget</p>
                <p className="text-xl font-black text-foreground">{project.metrics.estHours}h</p>
             </div>
              <div className="text-center">
                 <p className="text-[10px] uppercase font-bold text-muted-foreground">Hours Burned</p>
                 <p className="text-xl font-black text-emerald-600 dark:text-emerald-400">{burned}h</p>
              </div>
              <div className="text-center">
                 <p className="text-[10px] uppercase font-bold text-muted-foreground">Overall Project Completion</p>
                 <p className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                   {project.metrics.manualPercent || 0}%
                 </p>
              </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
