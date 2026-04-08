import * as XLSX from "xlsx";

export interface UserRow {
  name: string;
  designation: string;
  tech?: string;
  location?: string;
  availability: number;
  allocation: number;
  projects: Record<string, number>;
  metrics?: Record<string, string | number>;
}

export interface ProjectMetrics {
  sprint?: string;
  startDate?: string;
  endDate?: string;
  totalStoryPts?: number;
  burnedStoryPts?: number;
  estHours?: number;
  hoursBurned?: number;
  status?: string;
  storyPtsPercent?: number;
  hoursPercent?: number;
  manualPercent?: number;
  description?: string;
  techStack?: string;
  department?: string;
  owner?: string;
  businessUser?: string;
}

export interface TaskItem {
  id: number;
  taskName: string;
  projectName: string;
  status: string;
  assignedTo: string;
  hoursAllocated: number;
  startDate: string;
  endDate: string;
  priority: string;
}

export interface TaskStats {
  total: number;
  completed: number;
  inProgress: number;
  notStarted: number;
  completionPercent: number;
}

export interface ProjectSummary {
  name: string;
  totalAllocation: number;
  userCount: number;
  users: { name: string; designation: string; hours: number }[];
  metrics?: ProjectMetrics;
  tasks?: TaskItem[];
  taskStats?: TaskStats;
}

export interface DashboardData {
  users: UserRow[];
  projects: ProjectSummary[];
  projectNames: string[];
  totalEmployees: number;
  totalAvailability: number;
  totalAllocation: number;
  projectCount: number;
  rawRows: any[];
}

export function isInvalidProjectName(name: string): boolean {
  if (!name) return true;
  const lower = name.toLowerCase();
  return (
    lower.includes("total") ||
    lower.includes("portfolio average") ||
    lower.includes("colour legend") ||
    lower.includes("blue text") ||
    lower.includes("black text") ||
    lower.includes("user must fill") ||
    lower.includes("burnt hrs") ||
    lower.includes("burned hrs") ||
    lower.includes("story pts") ||
    lower.includes("end date") ||
    lower.includes("start date") ||
    lower.trim() === "#" ||
    /^\d+$/.test(lower.trim())
  );
}

export function parseExcelFile(file: File): Promise<DashboardData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        
        let targetRows: any[][] = [];
        let targetSheetName = "";
        let finalHeaders: string[] = [];
        let finalHeaderRowIdx = -1;

        // Try to find a sheet that actually contains data
        for (const sheetName of workbook.SheetNames) {
          const sheet = workbook.Sheets[sheetName];
          const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
          
          if (!rows || rows.length === 0) continue;

          // Search first 20 rows of this sheet for headers
          for (let i = 0; i < Math.min(rows.length, 20); i++) {
            const currentRow = (rows[i] || []).map((h) => String(h ?? "").trim());
            // Filter empty strings
            const nonEmptyColumns = currentRow.filter(h => h.length > 0);
            
            // Skip title rows that act as a single big header and don't represent table columns
            if (nonEmptyColumns.length < 3) continue;

            const hasNameOrResource = currentRow.some(h => /name|resource|emp/i.test(h) && !/tracker/i.test(h));
            const hasOtherFields = currentRow.some(h => /alloc|avail|desig|role|title/i.test(h));

            if (hasNameOrResource && hasOtherFields) {
              targetRows = rows;
              targetSheetName = sheetName;
              finalHeaders = currentRow;
              finalHeaderRowIdx = i;
              break;
            }
          }
          if (finalHeaderRowIdx !== -1) break; // Found it!
        }

        // If no sheet matches, fallback to the first sheet's first row that has multiple columns
        if (finalHeaderRowIdx === -1) {
          targetSheetName = workbook.SheetNames[0];
          const rows = XLSX.utils.sheet_to_json(workbook.Sheets[targetSheetName], { header: 1 }) as any[][];
          targetRows = rows;

          // 1. Try to find headers with keywords first
          for (let i = 0; i < Math.min(rows.length, 25); i++) {
             const row = (rows[i] || []).map((h) => String(h ?? "").trim());
             const nonEmpty = row.filter(h => h.length > 0);
             if (nonEmpty.length < 3) continue;

             const isMetadata = row.some(h => /sprint|story|end date|burned hrs|manual %/i.test(h));
             const isResource = row.some(h => /name|designation|avail|allocation/i.test(h)) && !row.some(h => /metadata/i.test(h));
             
             if (isMetadata || isResource) {
                 finalHeaders = row;
                 finalHeaderRowIdx = i;
                 break;
             }
          }

          // 2. If no keywords found, take first row with at least 5 columns (likely a table)
          if (finalHeaderRowIdx === -1) {
             for (let i = 0; i < Math.min(rows.length, 15); i++) {
               const nonEmpty = (rows[i] || []).filter(h => String(h ?? "").trim().length > 0);
               if (nonEmpty.length >= 5) {
                 finalHeaders = (rows[i] || []).map((h) => String(h ?? "").trim());
                 finalHeaderRowIdx = i;
                 break;
               }
             }
          }

          if (finalHeaderRowIdx === -1) {
              finalHeaders = (targetRows[0] || []).map((h) => String(h ?? "").trim());
              finalHeaderRowIdx = 0;
          }
          console.warn("Could not find standard headers in any sheet, falling back to discovered row:", finalHeaderRowIdx);
        }

        console.log(`Processing sheet: "${targetSheetName}" with headers:`, finalHeaders);

        // Smarter prioritize header search
        const findBestIndex = (arr: string[], primary: RegExp, secondary: RegExp, exclude: RegExp) => {
          let idx = arr.findIndex(h => primary.test(h) && !exclude.test(h));
          if (idx === -1) {
            idx = arr.findIndex(h => secondary.test(h) && !exclude.test(h));
          }
          return idx;
        };

        const nameIdx = findBestIndex(finalHeaders, /resource name|full name|staff|employee name/i, /name/i, /project|client|company|total|task/i);
        const projNameIdx = finalHeaders.findIndex(h => /project name|project/i.test(h));
        
        let isProjectMetadataFile = false;

        if (nameIdx === -1) {
          if (projNameIdx !== -1 && finalHeaders.some(h => /sprint|story|end date/i.test(h))) {
            isProjectMetadataFile = true;
          } else {
            reject(new Error(`Could not find a valid Person Name column in sheet "${targetSheetName}". We found these columns: ${finalHeaders.join(", ")}. Please ensure one is named "Name" or "Resource Name".`));
            return;
          }
        }

        if (isProjectMetadataFile) {
           const projects: ProjectSummary[] = [];
           const sprintIdx = finalHeaders.findIndex(h => /sprint/i.test(h));
           const startDateIdx = finalHeaders.findIndex(h => /start date/i.test(h));
           const endDateIdx = finalHeaders.findIndex(h => /end date/i.test(h));
           const totalPtsIdx = finalHeaders.findIndex(h => /total story pts|total story points/i.test(h));
           const burnedPtsIdx = finalHeaders.findIndex(h => /burned story pts|burned story points/i.test(h));
           const estHoursIdx = finalHeaders.findIndex(h => /est\.? hours|planned hours|total hrs/i.test(h));
           const hoursBurnedIdx = finalHeaders.findIndex(h => /hours burned|burned hrs|burnt hrs|hrs burned|actual hrs/i.test(h));
           const statusIdx = finalHeaders.findIndex(h => /status|health|condition/i.test(h));
           const storyPtsPercentIdx = finalHeaders.findIndex(h => /story pts %|sp %/i.test(h));
           const hoursPercentIdx = finalHeaders.findIndex(h => /hours %|hr %/i.test(h));
           const manualPercentIdx = finalHeaders.findIndex(h => /manual %|m %/i.test(h));
           const descIdx = finalHeaders.findIndex(h => /desc|details/i.test(h));
           const ownerIdx = finalHeaders.findIndex(h => /owner|manager|pm/i.test(h));
           const techIdx = finalHeaders.findIndex(h => /tech|stack/i.test(h));

            const parsePercent = (val: any): number | undefined => {
              if (val === undefined || val === null || val === "") return undefined;
              const isString = typeof val === 'string';
              const hasPercentSign = isString && val.includes('%');
              const s = String(val).replace(/%/g, "").trim();
              let n = Number(s);
              if (isNaN(n)) return undefined;
              
              // Standardize to 0-100 scale
              // If it's a decimal (e.g., 0.65) without a % sign, it's likely meant to be 65%
              if (!hasPercentSign && n > 0 && n < 1) {
                return Math.round(n * 100);
              }
              return n;
            };

           for (let r = finalHeaderRowIdx + 1; r < targetRows.length; r++) {
               const row = targetRows[r];
               if (!row || !row[projNameIdx]) continue;
               const pName = String(row[projNameIdx] ?? "");
               if (isInvalidProjectName(pName)) continue;

               projects.push({
                   name: pName,
                   totalAllocation: 0,
                   userCount: 0,
                   users: [],
                   metrics: {
                       sprint: sprintIdx >= 0 ? String(row[sprintIdx] ?? "") : undefined,
                       startDate: startDateIdx >= 0 ? String(row[startDateIdx] ?? "") : undefined,
                       endDate: endDateIdx >= 0 ? String(row[endDateIdx] ?? "") : undefined,
                       totalStoryPts: totalPtsIdx >= 0 ? Number(row[totalPtsIdx]) : undefined,
                       burnedStoryPts: burnedPtsIdx >= 0 ? Number(row[burnedPtsIdx]) : undefined,
                       estHours: estHoursIdx >= 0 ? Number(row[estHoursIdx]) : undefined,
                       hoursBurned: hoursBurnedIdx >= 0 ? Number(row[hoursBurnedIdx]) : undefined,
                       status: statusIdx >= 0 ? String(row[statusIdx] ?? "") : undefined,
                       storyPtsPercent: storyPtsPercentIdx >= 0 ? parsePercent(row[storyPtsPercentIdx]) : undefined,
                       hoursPercent: hoursPercentIdx >= 0 ? parsePercent(row[hoursPercentIdx]) : undefined,
                       manualPercent: manualPercentIdx >= 0 ? parsePercent(row[manualPercentIdx]) : undefined,
                       description: descIdx >= 0 ? String(row[descIdx] ?? "") : undefined,
                       techStack: techIdx >= 0 ? String(row[techIdx] ?? "") : undefined,
                       owner: ownerIdx >= 0 ? String(row[ownerIdx] ?? "") : undefined,
                   }
               });
           }

           resolve({
             users: [],
             projects,
             projectNames: projects.map(p => p.name),
             totalEmployees: 0,
             totalAvailability: 0,
             totalAllocation: 0,
             projectCount: projects.length,
             rawRows: targetRows,
           });
           return;
        }

        const desigIdx = findBestIndex(finalHeaders, /designation|role|title/i, /position|job/i, /project|client/i);
        const availIdx = finalHeaders.findIndex(h => /avail/i.test(h));
        const allocIdx = finalHeaders.findIndex(h => /alloc/i.test(h));

        console.log("Column mapping indices:", { name: nameIdx, desig: desigIdx, avail: availIdx, alloc: allocIdx });

        const coreIndices = new Set([nameIdx, desigIdx, availIdx, allocIdx].filter((i) => i >= 0));
        const projectCols: { idx: number; name: string }[] = [];
        finalHeaders.forEach((h, i) => {
          if (!coreIndices.has(i) && h && !isInvalidProjectName(h)) {
            projectCols.push({ idx: i, name: h });
          }
        });

        const users: UserRow[] = [];
        for (let r = finalHeaderRowIdx + 1; r < targetRows.length; r++) {
          const row = targetRows[r];
          if (!row || !row[nameIdx]) continue;
          if (isInvalidProjectName(String(row[nameIdx]))) continue;

          const projects: Record<string, number> = {};
          projectCols.forEach(({ idx, name }) => {
            const val = Number(row[idx]) || 0;
            if (val > 0) projects[name] = val;
          });

          users.push({
            name: String(row[nameIdx] ?? ""),
            designation: desigIdx >= 0 ? String(row[desigIdx] ?? "") : "Employee",
            availability: availIdx >= 0 ? (Number(row[availIdx]) || 0) : 8,
            allocation: allocIdx >= 0 ? (Number(row[allocIdx]) || 0) : 0,
            projects,
            metrics: {}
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
          rawRows: targetRows,
        });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsArrayBuffer(file);
  });
}

export function mergeDashboardData(sources: DashboardData[]): DashboardData {
  if (sources.length === 0) throw new Error("No data sources to merge");
  if (sources.length === 1) return sources[0];

  const userMap = new Map<string, UserRow>();
  const projectNamesSet = new Set<string>();

  sources.forEach(source => {
    source.projectNames.forEach(pn => projectNamesSet.add(pn));

    source.users.forEach(u => {
      const existing = userMap.get(u.name.toLowerCase().trim());
      if (existing) {
        // Merge designation, tech and location (prefer non-empty)
        if (!existing.designation && u.designation) existing.designation = u.designation;
        if (!existing.tech && u.tech) existing.tech = u.tech;
        if (!existing.location && u.location) existing.location = u.location;
        
        // Merge availability (take max, assume it's standard weekly hours)
        existing.availability = Math.max(existing.availability, u.availability);
        
        // Merge projects additively
        Object.entries(u.projects).forEach(([pn, hrs]) => {
          existing.projects[pn] = (existing.projects[pn] || 0) + hrs;
        });

        // Recalculate total allocation based on merged projects
        existing.allocation = Object.values(existing.projects).reduce((sum, h) => sum + h, 0);
      } else {
        userMap.set(u.name.toLowerCase().trim(), {
           ...u,
           projects: { ...u.projects }
        });
      }
    });
  });

  const mergedUsers = Array.from(userMap.values());
  const projectNames = Array.from(projectNamesSet);

  const projectMap = new Map<string, ProjectSummary>();
  
  // Pre-populate project metrics from any sources that have them
  sources.forEach(s => {
    s.projects.forEach(p => {
      const pKey = p.name.toLowerCase().trim();
      if (!projectMap.has(pKey)) {
        projectMap.set(pKey, { name: p.name, totalAllocation: 0, userCount: 0, users: [], metrics: p.metrics });
      } else if (p.metrics) {
        const existing = projectMap.get(pKey)!;
        existing.metrics = { ...existing.metrics, ...p.metrics };
      }
    });
  });

  mergedUsers.forEach((u) => {
    Object.entries(u.projects).forEach(([pn, hrs]) => {
      const pKey = pn.toLowerCase().trim();
      let ps = projectMap.get(pKey);
      if (!ps) {
        // If somehow a project exists in user but wasn't in the project names set (fallback/safety)
        ps = { name: pn, totalAllocation: 0, userCount: 0, users: [] };
        projectMap.set(pKey, ps);
      }
      
      ps.totalAllocation += hrs;
      ps.userCount++;
      ps.users.push({ name: u.name, designation: u.designation, hours: hrs });
    });
  });

  return {
    users: mergedUsers,
    projects: Array.from(projectMap.values()),
    projectNames,
    totalEmployees: mergedUsers.length,
    totalAvailability: mergedUsers.reduce((s, u) => s + u.availability, 0),
    totalAllocation: mergedUsers.reduce((s, u) => s + u.allocation, 0),
    projectCount: projectNames.length,
    rawRows: sources.flatMap(s => s.rawRows),
  };
}
