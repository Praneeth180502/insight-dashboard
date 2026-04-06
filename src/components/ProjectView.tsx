import type { DashboardData } from "@/lib/parseExcel";

interface Props {
  data: DashboardData;
}

export default function ProjectView({ data }: Props) {
  return (
    <div className="space-y-6">
      {/* Project summary bar */}
      <div className="overflow-x-auto rounded-lg border border-border shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-table-header text-primary-foreground">
              <th colSpan={data.projects.length} className="px-4 py-2 text-center font-bold text-base tracking-wide">
                PROJECTS
              </th>
            </tr>
            <tr className="bg-table-header/90 text-primary-foreground">
              {data.projects.map((p) => (
                <th key={p.name} className="px-4 py-3 text-center font-semibold whitespace-nowrap">
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="bg-card">
              {data.projects.map((p) => (
                <td key={p.name} className="px-4 py-3 text-center">
                  <span className="text-lg font-bold text-foreground">{p.totalAllocation}</span>
                  <span className="text-xs text-muted-foreground ml-1">hrs</span>
                  <span className="block text-xs text-muted-foreground">{p.userCount} member{p.userCount !== 1 ? "s" : ""}</span>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Per-project detail cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {data.projects.map((p) => (
          <div key={p.name} className="rounded-lg border border-border bg-card shadow-sm overflow-hidden">
            <div className="bg-table-header px-4 py-3">
              <h3 className="font-semibold text-primary-foreground">{p.name}</h3>
              <p className="text-xs text-primary-foreground/70">
                {p.totalAllocation} hrs · {p.userCount} member{p.userCount !== 1 ? "s" : ""}
              </p>
            </div>
            <div className="divide-y divide-border">
              {p.users.map((u, i) => (
                <div key={i} className="px-4 py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-foreground">{u.name}</p>
                    <p className="text-xs text-muted-foreground">{u.designation}</p>
                  </div>
                  <span className="font-semibold text-primary">{u.hours} hrs</span>
                </div>
              ))}
              {p.users.length === 0 && (
                <p className="px-4 py-3 text-sm text-muted-foreground italic">No allocations</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
