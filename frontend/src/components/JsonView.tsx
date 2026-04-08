import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Download, Copy, Check, Braces, Table as TableIcon } from "lucide-react";
import { useState } from "react";
import { type DashboardData } from "@/lib/parseExcel";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface JsonViewProps {
  data: DashboardData;
}

export default function JsonView({ data }: JsonViewProps) {
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<"processed" | "raw">("processed");
  const { toast } = useToast();
  
  const currentData = view === "processed" 
    ? { 
        users: data.users, 
        projects: data.projects, 
        stats: {
          totalEmployees: data.totalEmployees,
          totalAvailability: data.totalAvailability,
          totalAllocation: data.totalAllocation,
          projectCount: data.projectCount
        }
      }
    : data.rawRows;

  const jsonStr = JSON.stringify(currentData, null, 2);

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonStr);
    setCopied(true);
    toast({ title: "Copied to clipboard" });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${view}-data-${new Date().getTime()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast({ title: "JSON downloaded" });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row justify-between items-center bg-card p-3 rounded-xl border border-border shadow-sm gap-4">
        <Tabs value={view} onValueChange={(v) => setView(v as any)} className="w-full md:w-auto">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="processed" className="gap-2">
              <Braces className="h-4 w-4" />
              Processed
            </TabsTrigger>
            <TabsTrigger value="raw" className="gap-2">
              <TableIcon className="h-4 w-4" />
              Raw Sheet
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex gap-2 w-full md:w-auto">
          <Button variant="outline" size="sm" onClick={handleCopy} className="flex-1 md:flex-none gap-2">
            {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy JSON"}
          </Button>
          <Button variant="default" size="sm" onClick={handleDownload} className="flex-1 md:flex-none gap-2">
            <Download className="h-4 w-4" />
            Download
          </Button>
        </div>
      </div>

      <div className="relative group">
        <div className="absolute top-4 right-4 text-[10px] uppercase font-bold text-muted-foreground bg-background/50 backdrop-blur px-2 py-1 rounded border border-border pointer-events-none opacity-50 group-hover:opacity-100 transition-opacity">
          {view === 'processed' ? 'Formatted Data Structure' : 'Original Raw Rows'}
        </div>
        <div className="rounded-xl border border-border bg-[#0f172a] p-6 shadow-inner overflow-hidden">
          <ScrollArea className="h-[600px] w-full">
            <pre className="text-xs font-mono text-blue-100/90 leading-relaxed whitespace-pre font-medium selection:bg-blue-500/30">
              {jsonStr}
            </pre>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
