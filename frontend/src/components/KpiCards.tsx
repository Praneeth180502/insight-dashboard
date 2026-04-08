import { Users, Clock, BarChart3, FolderKanban } from "lucide-react";
import { motion } from "framer-motion";
import type { DashboardData } from "@/lib/parseExcel";

interface Props {
  data: DashboardData;
}

const cards = [
  { key: "totalEmployees", label: "Total Employees", icon: Users, color: "bg-kpi-blue" },
  { key: "totalAvailability", label: "Availability (hrs)", icon: Clock, color: "bg-kpi-green" },
  { key: "totalAllocation", label: "Allocation (hrs)", icon: BarChart3, color: "bg-kpi-orange" },
  { key: "projectCount", label: "Projects", icon: FolderKanban, color: "bg-kpi-purple" },
] as const;

export default function KpiCards({ data }: Props) {
  // Context detection:
  // User View: data.totalEmployees === 1
  // Project View: data.projectCount === 1
  const isUserView = data.totalEmployees === 1;
  const isProjectView = data.projectCount === 1;

  const visibleCards = cards.filter(c => {
    // Hide 'totalEmployees' only if it's a User View and NOT a Project View
    if (c.key === "totalEmployees" && isUserView && !isProjectView) return false;
    return true;
  });
  
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {visibleCards.map((c) => {
        let label: string = c.label;
        if (c.key === "totalEmployees" && isProjectView) {
          label = "Team Members";
        }

        return (
          <motion.div
            key={c.key}
            whileHover={{ scale: 1.05, boxShadow: "0px 10px 20px rgba(0,0,0,0.2)", y: -2 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className={`${c.color} rounded-lg p-5 flex items-center gap-4 shadow-sm animate-in fade-in duration-300 relative z-10 cursor-default`}
          >
            <div className="bg-primary-foreground/20 rounded-full p-3">
              <c.icon className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <p className="text-fluid-xs text-primary-foreground/80">{label}</p>
              <p className="text-fluid-xl font-bold text-primary-foreground leading-tight">
                {data[c.key]}
              </p>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
