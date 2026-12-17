import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LogOut, RotateCcw } from "lucide-react";
import { useState } from "react";

import { DemoAccountList } from "@/components/shiftku/DemoSwitcher";
import { Avatar, Button, Card, ConfirmDialog, PageHeader, SkeletonList } from "@/components/shiftku/ui";
import { usePageReady, useStore, useWs } from "@/lib/shiftku/store";
import { toast } from "@/lib/shiftku/toast";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [ { title: "Profil — ShiftKu" }, { name: "description", content: "Akun Anda, ganti peran demo, dan keluar dari ShiftKu." }, { property: "og:title", content: "Profil — ShiftKu" }, { property: "og:description", content: "Akun Anda, ganti peran demo, dan keluar dari ShiftKu." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" } ] }),
  component: ProfilePage,
});

function ProfilePage() {
  const ws = useWs();
  const ready = usePageReady();
  const { actions } = useStore();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  if (!ws || !ready) return <SkeletonList count={2} />;
  return (
    <div className="space-y-4">
      <PageHeader title="Profil" subtitle={ws.workspace.name} />
      <Card className="flex items-center gap-3">
        <Avatar name={ws.me.name} />
        <div className="min-w-0">
          <p className="truncate text-base font-bold text-foreground">{ws.me.name}</p>
          <p className="truncate text-sm text-muted-foreground">{ws.me.title} · {ws.me.email}</p>
        </div>
      </Card>
      <Card>
        <h2 className="mb-3 text-base font-bold text-foreground">Ganti akun demo</h2>
        <DemoAccountList />
      </Card>
      <div className="grid gap-3 sm:grid-cols-2">
        <Button variant="outline" onClick={() => setConfirm(true)}><RotateCcw className="size-4" aria-hidden />Reset Data Demo</Button>
        <Button variant="secondary" onClick={() => { actions.logout(); void navigate({ to: "/login" }); }}><LogOut className="size-4" aria-hidden />Keluar</Button>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="Reset semua data demo?" description="Semua perubahan jadwal, tugas, dan pengumuman di perangkat ini akan kembali ke data awal Kopi Senja Makassar." confirmLabel="Reset Data" onConfirm={() => { actions.resetDemo(); toast("Data demo dikembalikan seperti semula"); }} />
    </div>
  );
}
