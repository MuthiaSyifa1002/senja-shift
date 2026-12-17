import { useNavigate } from "@tanstack/react-router";
import { Coffee, ShieldCheck } from "lucide-react";

import { DEMO_ADMIN_ID, DEMO_BARISTA_ID } from "@/lib/shiftku/seed";
import { useStore } from "@/lib/shiftku/store";
import { toast } from "@/lib/shiftku/toast";

import { Avatar, Badge, Button } from "./ui";

/** One-tap role switching so a tester can try Admin and staff views on a single device. */
export function useDemoLogin() {
  const { actions } = useStore();
  const navigate = useNavigate();
  return (userId: string, name: string) => {
    if (!actions.loginAs(userId)) {
      toast(
        `Akun demo ${name} sudah dikeluarkan dari ruang kerja. Tekan "Reset Data Demo" untuk memulihkannya.`,
        "error",
      );
      return;
    }
    toast(`Anda sekarang masuk sebagai ${name}`);
    void navigate({ to: "/dashboard" });
  };
}

export function DemoQuickButtons() {
  const login = useDemoLogin();
  return (
    <div className="grid gap-3">
      <Button variant="primary" className="h-12" onClick={() => login(DEMO_ADMIN_ID, "Raka Pratama")}>
        <ShieldCheck className="size-4" aria-hidden />
        Masuk sebagai Demo Admin
      </Button>
      <Button variant="outline" className="h-12" onClick={() => login(DEMO_BARISTA_ID, "Budi Santoso")}>
        <Coffee className="size-4" aria-hidden />
        Masuk sebagai Demo Karyawan (Barista)
      </Button>
    </div>
  );
}

export function DemoAccountList() {
  const { data, me } = useStore();
  const login = useDemoLogin();
  const demos = (data?.users ?? []).filter((u) => u.id.startsWith("demo-"));
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {demos.map((u) => {
        const current = u.id === me?.id;
        return (
          <li key={u.id}>
            <button
              type="button"
              disabled={current}
              onClick={() => login(u.id, u.name)}
              className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-border bg-background p-2 text-left focus-visible:outline-2 focus-visible:outline-ring disabled:border-primary"
            >
              <Avatar name={u.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">{u.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {u.role === "admin" ? "Admin" : u.status === "pending" ? "Karyawan baru (pending)" : u.division}
                </span>
              </span>
              {current && <Badge tone="primary">Aktif</Badge>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
