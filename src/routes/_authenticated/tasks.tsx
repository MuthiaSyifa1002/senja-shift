import { createFileRoute } from "@tanstack/react-router";
import { Camera, Check, ListChecks } from "lucide-react";
import { motion } from "motion/react";

import { Badge, Button, Card, DivisionBadge, EmptyState, PageHeader, ProgressBar, RollingNumber, ShiftBadge, SkeletonList, itemVariants, listVariants } from "@/components/shiftku/ui";
import { firstName, formatTime, percent, tasksForUser } from "@/lib/shiftku/logic";
import { usePageReady, useStore, useWs } from "@/lib/shiftku/store";
import { toast } from "@/lib/shiftku/toast";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/tasks")({
  head: () => ({ meta: [ { title: "Tugas Harian — ShiftKu" }, { name: "description", content: "Checklist SOP harian sesuai shift dan divisi Anda." }, { property: "og:title", content: "Tugas Harian — ShiftKu" }, { property: "og:description", content: "Checklist SOP harian sesuai shift dan divisi Anda." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" } ] }),
  component: TasksPage,
});

function TasksPage() {
  const ws = useWs();
  const ready = usePageReady();
  const { actions, refresh } = useStore();
  if (!ws || !ready) return <SkeletonList />;
  const myTypes = ws.shifts.filter((s) => s.date === ws.today && s.userId === ws.me.id).map((s) => s.type);
  const tasks = [...tasksForUser(ws.tasks, ws.me, myTypes)].sort((a, b) => Number(Boolean(a.doneAt)) - Number(Boolean(b.doneAt)));
  const done = tasks.filter((t) => t.doneAt).length;
  const pct = percent(done, tasks.length);
  return (
    <div>
      <PageHeader title="Tugas Harian" subtitle={ws.isAdmin ? "Semua checklist SOP hari ini" : "Sesuai divisi dan shift Anda hari ini"} />
      <Card className="mb-4">
        <p className="flex items-baseline text-3xl font-extrabold text-primary"><RollingNumber value={pct} />%</p>
        <p className="mb-3 text-sm text-muted-foreground">{done} dari {tasks.length} tugas selesai</p>
        <ProgressBar value={pct} label="Progres tugas" />
      </Card>
      {tasks.length === 0 ? (
        <EmptyState icon={ListChecks} title="Belum ada tugas untuk Anda" description="Tidak ada checklist SOP untuk divisi dan shift Anda saat ini." action={<Button onClick={refresh}>Muat Ulang Daftar</Button>} />
      ) : (
        <motion.ul variants={listVariants} initial="hidden" animate="show" className="space-y-3">
          {tasks.map((t) => {
            const isDone = Boolean(t.doneAt);
            const by = ws.userById(t.doneBy);
            return (
              <motion.li key={t.id} layout variants={itemVariants} className="flex items-start gap-3 rounded-4xl border border-border bg-card p-4 shadow-soft">
                <button
                  type="button"
                  disabled={ws.isAdmin}
                  aria-label={(isDone ? "Batalkan selesai: " : "Tandai selesai: ") + t.title}
                  onClick={() => {
                    if (isDone) return actions.uncompleteTask(t.id);
                    const err = actions.completeTask(t.id, null);
                    if (err) toast(err, "error");
                  }}
                  className={cn("flex size-11 shrink-0 items-center justify-center rounded-lg border border-mist focus-visible:outline-2 focus-visible:outline-ring", isDone && "border-primary bg-primary text-primary-foreground")}
                >
                  {isDone && <Check className="size-5" aria-hidden />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-base font-semibold text-foreground", isDone && "line-through opacity-60")}>{t.title}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <ShiftBadge type={t.shift} />
                    <DivisionBadge division={t.division} />
                    {t.requirePhoto && <Badge tone="danger"><Camera className="size-3" aria-hidden />Wajib Foto</Badge>}
                  </div>
                  {t.doneAt && <p className="mt-1.5 text-xs text-muted-foreground">Selesai {formatTime(t.doneAt)} oleh {by ? firstName(by.name) : "rekan"}</p>}
                </div>
              </motion.li>
            );
          })}
        </motion.ul>
      )}
    </div>
  );
}
