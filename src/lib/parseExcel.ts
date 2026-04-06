import * as XLSX from "xlsx";

export interface UserRow {
  name: string;
  designation: string;
  availability: number;
  allocation: number;
  projects: Record<string, number>;
}

export interface ProjectSummary {
  name: string;
  totalAllocation: number;
  userCount: number;
  users: { name: string; designation: string; hours: number }[];
}

export interface DashboardData {
  users: UserRow[];
  projects: ProjectSummary[];
  projectNames: string[];
  totalEmployees: number;
  totalAvailability: number;
  totalAllocation: number;
  projectCount: number;
}

export function parseExcelFile(file: File): Promise<DashboardData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        if (rows.length < 2) {
          reject(new Error("Excel file must have at least a header row and one data row"));
          return;
        }

        const headers = rows[0].map((h: any) => String(h ?? "").trim());

        // Find key columns
        const nameIdx = headers.findIndex((h) =>
          /name/i.test(h)
        );
        const desigIdx = headers.findIndex((h) =>
          /designation|role|title/i.test(h)
        );
        const availIdx = headers.findIndex((h) =>
          /availab/i.test(h)
        );
        const allocIdx = headers.findIndex((h) =>
          /allocat/i.test(h)
        );

        // All other columns after the core 4 are treated as projects
        const coreIndices = new Set([nameIdx, desigIdx, availIdx, allocIdx].filter((i) => i >= 0));
        const projectCols: { idx: number; name: string }[] = [];
        headers.forEach((h, i) => {
          if (!coreIndices.has(i) && h) {
            projectCols.push({ idx: i, name: h });
          }
        });

        const users: UserRow[] = [];

        for (let r = 1; r < rows.length; r++) {
          const row = rows[r];
          if (!row || !row[nameIdx]) continue;

          const projects: Record<string, number> = {};
          projectCols.forEach(({ idx, name }) => {
            const val = Number(row[idx]) || 0;
            if (val > 0) projects[name] = val;
          });

          users.push({
            name: String(row[nameIdx] ?? ""),
            designation: String(row[desigIdx] ?? ""),
            availability: Number(row[availIdx]) || 0,
            allocation: Number(row[allocIdx]) || 0,
            projects,
          });
        }

        const projectNames = projectCols.map((p) => p.name);

        const projectMap = new Map<string, ProjectSummary>();
        projectNames.forEach((pn) =>
          projectMap.set(pn, { name: pn, totalAllocation: 0, userCount: 0, users: [] })
        );

        users.forEach((u) => {
          Object.entries(u.projects).forEach(([pn, hrs]) => {
            const ps = projectMap.get(pn);
            if (ps) {
              ps.totalAllocation += hrs;
              ps.userCount++;
              ps.users.push({ name: u.name, designation: u.designation, hours: hrs });
            }
          });
        });

        resolve({
          users,
          projects: Array.from(projectMap.values()),
          projectNames,
          totalEmployees: users.length,
          totalAvailability: users.reduce((s, u) => s + u.availability, 0),
          totalAllocation: users.reduce((s, u) => s + u.allocation, 0),
          projectCount: projectNames.length,
        });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsArrayBuffer(file);
  });
}
