import { Bell, AlertTriangle, CheckCircle, Info } from "lucide-react";
import { useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { DashboardData } from "@/lib/parseExcel";

interface Props {
  data: DashboardData | null;
}

export default function NotificationCenter({ data }: Props) {
  const [isOpen, setIsOpen] = useState(false);

  if (!data) return null;

  const parseExcelDate = (val: any): Date | null => {
    const v = Number(val);
    if (!isNaN(v) && v > 20000) {
      return new Date(Math.round((v - 25569) * 86400 * 1000));
    }
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const notifications: { id: string; title: string; message: string; type: "overdue" | "upcoming" | "info"; date?: Date }[] = [];

  data.projects.forEach(p => {
    if (p.metrics?.endDate) {
      const end = parseExcelDate(p.metrics.endDate);
      if (end) {
        const endCompare = new Date(end);
        endCompare.setHours(0, 0, 0, 0);

        const diffDays = Math.ceil((endCompare.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        
        if (diffDays < 0) {
          notifications.push({
            id: `overdue-${p.name}`,
            title: "Project Overdue",
            message: `Project "${p.name}" passed its end date on ${end.toLocaleDateString()}.`,
            type: "overdue",
            date: end
          });
        } else if (diffDays <= 30) {
          // Changed to 30 days to show more "overhead" projects
          notifications.push({
            id: `upcoming-${p.name}`,
            title: diffDays === 0 ? "Deadline Today!" : "Deadline Approaching",
            message: diffDays === 0 
              ? `Project "${p.name}" is due today!`
              : `Project "${p.name}" ends in ${diffDays} day${diffDays === 1 ? "" : "s"} (${end.toLocaleDateString()}).`,
            type: "upcoming",
            date: end
          });
        }
      }
    }
  });

  const count = notifications.length;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button className="relative p-2.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-2xl transition-all duration-300 group active:scale-95 border border-transparent hover:border-primary/20">
          <Bell className="h-5 w-5 transition-transform group-hover:rotate-12" />
          {count > 0 && (
            <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-black text-white border-2 border-background shadow-sm animate-in zoom-in duration-300">
              {count}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between border-b px-4 py-3 bg-muted/20">
          <h3 className="font-semibold text-sm">Notifications</h3>
          <span className="text-[10px] bg-muted px-2 py-0.5 rounded-full text-muted-foreground">{count} New</span>
        </div>
        <ScrollArea className="h-[300px]">
          {notifications.length > 0 ? (
            <div className="divide-y">
              {notifications.map((n) => (
                <div key={n.id} className="p-4 hover:bg-accent/5 transition-colors">
                  <div className="flex gap-3">
                    <div className={`mt-1 h-2 w-2 rounded-full shrink-0 ${
                      n.type === "overdue" ? "bg-red-500" : n.type === "upcoming" ? "bg-amber-500" : "bg-blue-500"
                    }`} />
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold leading-none">{n.title}</p>
                        {n.type === "overdue" && <AlertTriangle className="h-3 w-3 text-red-500" />}
                      </div>
                      <p className="text-[11px] text-muted-foreground line-clamp-2">
                        {n.message}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-[200px] text-center p-6">
              <CheckCircle className="h-8 w-8 text-muted-foreground/30 mb-2" />
              <p className="text-xs text-muted-foreground">All projects are on schedule!</p>
            </div>
          )}
        </ScrollArea>
        <div className="border-t p-2 text-center">
            <button className="text-[10px] text-primary hover:underline font-medium">Clear All</button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
