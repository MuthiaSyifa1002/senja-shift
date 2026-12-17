import { Link, createFileRoute } from "@tanstack/react-router";
import { CalendarX2, Copy, Megaphone } from "lucide-react";
import { motion } from "motion/react";

import { Badge, Button, Card, EmptyState, MorphButton, ProgressBar, RollingNumber, SkeletonList, btnClass, itemVariants, listVariants } from "@/components/shiftku/ui";
import { firstName, formatDate, percent, readCount } from "@/lib/shiftku/logic";
import { usePageReady, useStore, useWs } from "@/lib/shiftku/store";
import { copyText } from "@/lib/shiftku/toast";
import { SHIFT_HOURS, SHIFT_TYPES } from "@/lib/shiftku/types";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [ { title: "Beranda — ShiftKu" }, { name: "description", content: "Ringkasan jadwal shift hari ini dan papan pengumuman tim Anda." }, { property: "og:title", content: "Beranda — ShiftKu" }, { property: "og:description", content: "Ringkasan jadwal shift hari ini dan papan pengumuman tim Anda." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" } ] }),
  component: Dashboard,
});

function Dashboard() {
  const ws = useWs();
  const ready = usePageReady();
  const { actions } = useStore();
  if (!ws || !ready) return <SkeletonList count={4} />;
  const todayShifts = ws.shifts.filter((s) => s.date === ws.today);
  const done = ws.tasks.filter((t) => t.doneAt).length;
  const sop = percent(done, ws.tasks.length);
  return (
    <div className="space-y-4">
      <section className="glass flex flex-wrap items-center justify-between gap-3 rounded-4xl p-4 shadow-soft">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted-foreground">Kode Ruang · {ws.workspace.name}</p>
          <p className="text-2xl font-extrabold tracking-wide text-primary">{ws.workspace.code}</p>
        </div>
        <Button variant="outline" onClick={() => void copyText(ws.workspace.code, "Kode Ruang disalin")}>
          <Copy className="size-4" aria-hidden />
          Salin
        </Button>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <section className="rounded-4xl bg-primary p-4 text-primary-foreground shadow-soft md:col-span-2 md:row-span-2">
          <h2 className="text-lg font-extrabold">Jadwal Shift Hari Ini</h2>
          <p className="text-sm opacity-80">{formatDate(ws.today)}</p>
          {todayShifts.length === 0 ? (
            <div className="mt-4 flex flex-col items-start gap-3 rounded-lg bg-primary-foreground/10 p-3">
              <CalendarX2 className="size-6" aria-hidden />
              <p className="text-sm">Belum ada yang dijadwalkan hari ini. Buka jadwal mingguan untuk mengaturnya.</p>
              <Link to="/schedule" className={btnClass("inverse")}>Buka Jadwal</Link>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {SHIFT_TYPES.filter((t) => todayShifts.some((s) => s.type === t)).map((t) => (
                <div key={t} className="rounded-lg bg-primary-foreground/10 p-3">
                  <p className="text-sm font-bold">{t} · {SHIFT_HOURS[t]}</p>
                  <ul className="mt-1 space-y-1 text-sm">
                    {todayShifts.filter((s) => s.type === t).map((s) => {
                      const u = ws.userById(s.userId);
                      return <li key={s.id}>{u?.name} · {u?.division}</li>;
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        <Card className="md:col-span-2">
          <h2 className="text-sm font-bold text-muted-foreground">Progres SOP Hari Ini</h2>
          <p className="mt-1 flex items-baseline text-4xl font-extrabold text-primary">
            <RollingNumber value={sop} />%
          </p>
          <p className="mb-3 text-sm text-muted-foreground">{done} dari {ws.tasks.length} tugas selesai</p>
          <ProgressBar value={sop} label="Progres SOP hari ini" />
        </Card>
        <Card>
          <h2 className="text-sm font-bold text-muted-foreground">Tim Aktif</h2>
          <p className="mt-1 text-4xl font-extrabold text-primary"><RollingNumber value={ws.staff.length} /></p>
        </Card>
        <Card>
          <h2 className="text-sm font-bold text-muted-foreground">Tukar Shift Berjalan</h2>
          <p className="mt-1 text-4xl font-extrabold text-primary">
            <RollingNumber value={ws.swaps.filter((s) => s.status.startsWith("menunggu")).length} />
          </p>
        </Card>

        <Card className="md:col-span-4">
          <h2 className="mb-3 text-lg font-extrabold text-primary">Papan Pengumuman</h2>
          {ws.announcements.length === 0 ? (
            <EmptyState icon={Megaphone} title="Belum ada pengumuman" description="Info penting dari atasan akan muncul di sini begitu dibuat." action={<Link to="/schedule" className={btnClass("primary")}>Lihat Jadwal</Link>} />
          ) : (
            <motion.ul variants={listVariants} initial="hidden" animate="show" className="grid gap-3 md:grid-cols-3">
              {ws.announcements.map((a) => {
                const read = readCount(a, ws.staff);
                const mine = a.readBy.includes(ws.me.id);
                return (
                  <motion.li key={a.id} layout variants={itemVariants} className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3">
                    <Badge tone={a.priority === "penting" ? "danger" : "neutral"}>{a.priority === "penting" ? "Penting" : "Info"}</Badge>
                    <h3 className="text-base font-bold text-foreground">{a.title}</h3>
                    <p className="flex-1 text-sm text-muted-foreground">{a.body}</p>
                    {ws.isAdmin ? (
                      <div>
                        <p className="mb-1.5 flex items-baseline gap-1 text-sm font-semibold text-foreground">
                          <RollingNumber value={read} />/{ws.staff.length} sudah membaca
                        </p>
                        <ProgressBar value={percent(read, ws.staff.length)} label={"Progres baca " + a.title} />
                      </div>
                    ) : mine ? (
                      <Badge tone="primary">Sudah dibaca, {firstName(ws.me.name)}</Badge>
                    ) : (
                      <MorphButton label="Saya Mengerti" run={() => true} onDone={() => actions.markRead(a.id)} />
                    )}
                  </motion.li>
                );
              })}
            </motion.ul>
          )}
        </Card>
      </div>
    </div>
  );
}
