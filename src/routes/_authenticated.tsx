import { Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Hourglass, LogOut, RefreshCw } from "lucide-react";
import { useEffect } from "react";

import { AppShell, Logo } from "@/components/shiftku/AppShell";
import { DemoAccountList } from "@/components/shiftku/DemoSwitcher";
import { Button, Card, SkeletonList } from "@/components/shiftku/ui";
import { useStore, useWs } from "@/lib/shiftku/store";
import { toast } from "@/lib/shiftku/toast";

// The session lives in the browser (demo data, no server yet), so the gate runs on the client.
export const Route = createFileRoute("/_authenticated")({
  component: AuthedLayout,
});

function AuthedLayout() {
  const { hydrated, me } = useStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (hydrated && !me) void navigate({ to: "/login", replace: true });
  }, [hydrated, me, navigate]);

  if (!hydrated || !me) {
    return (
      <div className="mx-auto max-w-5xl px-4 pt-24">
        <SkeletonList count={4} />
      </div>
    );
  }
  if (me.status === "pending") return <PendingScreen />;
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

function PendingScreen() {
  const { me, actions, refresh } = useStore();
  const ws = useWs();
  const navigate = useNavigate();
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-4 py-10">
      <div className="flex items-center gap-3">
        <Logo />
        <span className="text-lg font-extrabold text-primary">ShiftKu</span>
      </div>
      <Card className="text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-xl bg-secondary text-primary">
          <Hourglass className="size-6" aria-hidden />
        </span>
        <h1 className="mt-3 text-xl font-extrabold text-primary">Menunggu persetujuan atasan</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Halo {me?.name}, permintaan Anda untuk bergabung ke{" "}
          <strong className="text-foreground">{ws?.workspace.name}</strong> sudah terkirim. Begitu admin
          menerima dan menetapkan divisi Anda, jadwal dan tugas akan langsung muncul di sini.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Button
            onClick={() => {
              refresh();
              toast("Status masih menunggu. Coba hubungi atasan Anda bila mendesak.", "info");
            }}
          >
            <RefreshCw className="size-4" aria-hidden />
            Cek Status Lagi
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              actions.logout();
              void navigate({ to: "/login" });
            }}
          >
            <LogOut className="size-4" aria-hidden />
            Keluar
          </Button>
        </div>
      </Card>
      <Card>
        <h2 className="text-base font-bold text-foreground">Ganti akun demo</h2>
        <p className="mb-3 mt-1 text-sm text-muted-foreground">
          Masuk sebagai Raka (Admin) untuk menerima permintaan ini dari Beranda.
        </p>
        <DemoAccountList />
      </Card>
    </main>
  );
}
