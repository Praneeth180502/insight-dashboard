import { useState, useCallback } from "react";
import { Upload, LayoutDashboard } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { parseExcelFile, type DashboardData } from "@/lib/parseExcel";
import KpiCards from "@/components/KpiCards";
import UserView from "@/components/UserView";
import ProjectView from "@/components/ProjectView";
import { useToast } from "@/hooks/use-toast";

export default function Index() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setLoading(true);
      try {
        const parsed = await parseExcelFile(file);
        setData(parsed);
        toast({ title: "Data loaded", description: `${parsed.totalEmployees} users across ${parsed.projectCount} projects` });
      } catch (err: any) {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      } finally {
        setLoading(false);
        e.target.value = "";
      }
    },
    [toast]
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-primary shadow-md">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <LayoutDashboard className="h-7 w-7 text-primary-foreground" />
            <h1 className="text-xl font-bold text-primary-foreground tracking-tight">
              Resource Allocation Dashboard
            </h1>
          </div>
          <label>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleFile}
            />
            <Button variant="secondary" size="sm" className="cursor-pointer gap-2" asChild>
              <span>
                <Upload className="h-4 w-4" />
                {loading ? "Loading…" : "Upload Excel"}
              </span>
            </Button>
          </label>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        {!data ? (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <div className="rounded-full bg-muted p-6 mb-4">
              <Upload className="h-10 w-10 text-muted-foreground" />
            </div>
            <h2 className="text-lg font-semibold text-foreground mb-1">
              No data loaded
            </h2>
            <p className="text-muted-foreground text-sm max-w-md">
              Upload an Excel file with columns for Name, Designation, Availability, Allocation, and project-wise hours to get started.
            </p>
          </div>
        ) : (
          <>
            <KpiCards data={data} />

            <Tabs defaultValue="user" className="space-y-4">
              <TabsList>
                <TabsTrigger value="user">User View</TabsTrigger>
                <TabsTrigger value="project">Project View</TabsTrigger>
              </TabsList>

              <TabsContent value="user">
                <UserView data={data} />
              </TabsContent>
              <TabsContent value="project">
                <ProjectView data={data} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </main>
    </div>
  );
}
