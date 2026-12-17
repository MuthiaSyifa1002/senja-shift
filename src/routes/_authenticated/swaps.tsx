import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeftRight } from "lucide-react";
import { motion } from "motion/react";

import { Badge, Button, EmptyState, PageHeader, SkeletonList, btnClass, itemVariants, listVariants } from "@/components/shiftku/ui";
import { firstName, formatDate } from "@/lib/shiftku/logic";
import { usePageReady, useStore, useWs } from "@/lib/shiftku/store";
import { toast } from "@/lib/shiftku/toast";
import { SHIFT_HOURS, type SwapStatus } from "@/lib/shiftku/types";

export const Route = createFileRoute("/_authenticated/swaps")({
  head: () => ({ meta: [ { title: "Tukar Shift — ShiftKu" }, { name: "description", content: "Ajukan, setujui, dan pantau pertukaran shift antar rekan satu divisi." }, { property: "og:title", content: "Tukar Shift — ShiftKu" }, { property: "og:description", content: "Ajukan, setujui, dan pantau pertukaran shift antar rekan satu divisi." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" } ] }),
  component: SwapsPage,
});

const STATUS: Record<SwapStatus, string> = {
  menunggu_rekan: "Menunggu Konfirmasi Rekan",
  menunggu_admin: "Menunggu Persetujuan Admin",
  disetujui: "Disetujui",
  ditolak_rekan: "Rekan Tidak Bersedia",
  ditolak_admin: "Ditolak Admin",
};

function SwapsPage() {
  const ws = useWs();
  const ready = usePageReady();
  const { actions } = useStore();
  if (!ws || !ready) return <SkeletonList />;
  const list = ws.isAdmin ? ws.swaps : ws.swaps.filter((s) => s.requesterId === ws.me.id || s.targetId === ws.me.id);
  const line = (shiftId: string) => {
    const s = ws.shifts.find((x) => x.id === shiftId);
    return s ? formatDate(s.date) + " · " + s.type + " (" + SHIFT_HOURS[s.type] + ")" : "Jadwal sudah dihapus";
  };
  return (
    <div>
      <PageHeader title="Pusat Tukar Shift" subtitle="Ajukan → rekan bersedia → admin menyetujui" />
      {list.length === 0 ? (
        <EmptyState icon={ArrowLeftRight} title="Belum ada pengajuan tukar shift" description="Pengajuan tukar shift yang melibatkan Anda akan muncul di sini." action={<Link to="/schedule" className={btnClass("primary")}>Lihat Jadwal</Link>} />
      ) : (
        <motion.ul variants={listVariants} initial="hidden" animate="show" className="space-y-4">
          {list.map((s) => {
            const a = ws.userById(s.requesterId);
            const b = ws.userById(s.targetId);
            return (
              <motion.li key={s.id} layout variants={itemVariants} className="rounded-4xl border border-border bg-card p-4 shadow-soft">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-foreground">{a ? firstName(a.name) : "?"} ⇄ {b ? firstName(b.name) : "?"}</h2>
                  <Badge tone={s.status === "disetujui" ? "primary" : s.status.startsWith("ditolak") ? "danger" : "neutral"}>{STATUS[s.status]}</Badge>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">Shift awal {a ? firstName(a.name) : ""}: {line(s.requesterShiftId)}</p>
                <p className="text-sm text-muted-foreground">Shift awal {b ? firstName(b.name) : ""}: {line(s.targetShiftId)}</p>
                <p className="mt-2 text-sm text-foreground">“{s.reason}”</p>
                {s.status === "menunggu_rekan" && s.targetId === ws.me.id && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <Button variant="outline" onClick={() => actions.respondSwap(s.id, false)}>Tidak Bersedia</Button>
                    <Button onClick={() => { actions.respondSwap(s.id, true); toast("Anda bersedia. Menunggu persetujuan admin."); }}>Bersedia</Button>
                  </div>
                )}
                {s.status === "menunggu_admin" && ws.isAdmin && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <Button variant="outline" onClick={() => { const e = actions.decideSwap(s.id, false); if (e) toast(e, "error"); }}>Tolak</Button>
                    <Button onClick={() => { const e = actions.decideSwap(s.id, true); toast(e ?? "Disetujui. Jadwal keduanya sudah ditukar.", e ? "error" : "success"); }}>Setujui</Button>
                  </div>
                )}
              </motion.li>
            );
          })}
        </motion.ul>
      )}
    </div>
  );
}
