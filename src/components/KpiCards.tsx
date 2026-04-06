import { Users, Clock, BarChart3, FolderKanban } from "lucide-react";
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
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c) => (
        <div
          key={c.key}
          className={`${c.color} rounded-lg p-5 flex items-center gap-4 shadow-sm`}
        >
          <div className="bg-primary-foreground/20 rounded-full p-3">
            <c.icon className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <p className="text-sm text-primary-foreground/80">{c.label}</p>
            <p className="text-2xl font-bold text-primary-foreground">
              {data[c.key]}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
