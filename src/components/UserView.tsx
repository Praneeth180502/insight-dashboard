import type { DashboardData } from "@/lib/parseExcel";

interface Props {
  data: DashboardData;
}

export default function UserView({ data }: Props) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-table-header text-primary-foreground">
            <th className="px-4 py-3 text-left font-semibold">Name</th>
            <th className="px-4 py-3 text-left font-semibold">Designation</th>
            <th className="px-4 py-3 text-center font-semibold">Availability (hrs)</th>
            <th className="px-4 py-3 text-center font-semibold">Allocation (hrs)</th>
            {data.projectNames.map((p) => (
              <th key={p} className="px-4 py-3 text-center font-semibold whitespace-nowrap">
                {p}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.users.map((u, i) => {
            const utilization = u.availability > 0 ? u.allocation / u.availability : 0;
            const rowBg = i % 2 === 0 ? "bg-card" : "bg-muted/40";
            return (
              <tr key={i} className={`${rowBg} hover:bg-accent/30 transition-colors`}>
                <td className="px-4 py-3 font-medium text-foreground">{u.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{u.designation}</td>
                <td className="px-4 py-3 text-center">{u.availability}</td>
                <td className="px-4 py-3 text-center">
                  <span
                    className={`inline-block min-w-[3rem] rounded px-2 py-0.5 text-xs font-semibold ${
                      utilization > 0.9
                        ? "bg-destructive/10 text-destructive"
                        : utilization > 0.7
                        ? "bg-kpi-orange/10 text-kpi-orange"
                        : "bg-kpi-green/10 text-kpi-green"
                    }`}
                  >
                    {u.allocation}
                  </span>
                </td>
                {data.projectNames.map((p) => (
                  <td key={p} className="px-4 py-3 text-center text-muted-foreground">
                    {u.projects[p] || "–"}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
