import { createFileRoute } from "@tanstack/react-router";
import { CalendarX2, Share2 } from "lucide-react";
import { motion } from "motion/react";

import { Avatar, Button, Card, DivisionBadge, EmptyState, PageHeader, SkeletonList, itemVariants, listVariants } from "@/components/shiftku/ui";
import { formatDate, scheduleToWhatsApp, weekDates } from "@/lib/shiftku/logic";
import { usePageReady, useWs } from "@/lib/shiftku/store";
import { copyText } from "@/lib/shiftku/toast";
import { SHIFT_HOURS } from "@/lib/shiftku/types";

export const Route = createFileRoute("/_authenticated/schedule")({
  head: () => ({ meta: [ { title: "Jadwal Shift — ShiftKu" }, { name: "description", content: "Jadwal shift mingguan tim, lengkap dengan divisi dan jam kerja." }, { property: "og:title", content: "Jadwal Shift — ShiftKu" }, { property: "og:description", content: "Jadwal shift mingguan tim, lengkap dengan divisi dan jam kerja." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" } ] }),
  component: SchedulePage,
});

function SchedulePage() {
  const ws = useWs();
  const ready = usePageReady();
  if (!ws || !ready) return <SkeletonList />;
  const dates = weekDates(ws.today);
  const share = () => void copyText(scheduleToWhatsApp(ws.workspace.name, dates, ws.shifts, ws.users), "Teks jadwal disalin. Tempel di WhatsApp.");
  return (
    <div>
      <PageHeader title="Jadwal Shift Mingguan" subtitle="7 hari ke depan" action={<Button onClick={share}><Share2 className="size-4" aria-hidden />Bagikan ke WhatsApp</Button>} />
      <motion.div variants={listVariants} initial="hidden" animate="show" className="grid gap-4 md:grid-cols-2">
        {dates.map((d) => {
          const day = ws.shifts.filter((s) => s.date === d).sort((a, b) => a.type.localeCompare(b.type));
          return (
            <motion.div key={d} variants={itemVariants}>
              <Card>
                <h2 className="mb-3 text-base font-bold text-primary">{formatDate(d)}</h2>
                {day.length === 0 ? (
                  <EmptyState icon={CalendarX2} title="Belum ada jadwal di hari ini" description="Bagikan jadwal minggu ini agar tim tahu hari mana yang masih kosong." action={<Button variant="outline" onClick={share}>Bagikan Jadwal</Button>} />
                ) : (
                  <ul className="space-y-2">
                    {day.map((s) => {
                      const u = ws.userById(s.userId);
                      return (
                        <li key={s.id} className="flex items-center gap-3 rounded-lg border border-border bg-background p-2">
                          <Avatar name={u?.name ?? "?"} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-foreground">{u?.name}</p>
                            <p className="text-xs text-muted-foreground">{s.type} · {SHIFT_HOURS[s.type]}</p>
                          </div>
                          <DivisionBadge division={u?.division ?? null} />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}
