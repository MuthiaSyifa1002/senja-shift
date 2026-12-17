import { Link, useLocation } from "@tanstack/react-router";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  ArrowLeftRight,
  CalendarDays,
  House,
  ListChecks,
  RefreshCw,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { useStore, useWs } from "@/lib/shiftku/store";
import { cn } from "@/lib/utils";

import { softSpring, spring } from "./ui";

const NAV: { to: "/dashboard" | "/schedule" | "/tasks" | "/swaps" | "/profile"; label: string; icon: LucideIcon }[] = [
  { to: "/dashboard", label: "Beranda", icon: House },
  { to: "/schedule", label: "Jadwal", icon: CalendarDays },
  { to: "/tasks", label: "Tugas", icon: ListChecks },
  { to: "/swaps", label: "Tukar", icon: ArrowLeftRight },
  { to: "/profile", label: "Profil", icon: UserRound },
];

export function Logo({ className }: { className?: string | undefined }) {
  return <img src="/favicon.svg" alt="" width={36} height={36} className={cn("size-9 rounded-lg", className)} />;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { refresh } = useStore();
  const ws = useWs();
  const { pathname } = useLocation();
  const reduce = useReducedMotion();

  // Pull-to-refresh: the content follows the finger with resistance, then springs back.
  const scrollRef = useRef<HTMLElement>(null);
  const startY = useRef<number | null>(null);
  const pull = useMotionValue(0);
  const [refreshing, setRefreshing] = useState(false);
  const [armed, setArmed] = useState(false);
  useMotionValueEvent(pull, "change", (v) => setArmed(v >= 64));
  const cellOpacity = useTransform(pull, [0, 30], [0, 1]);
  const cellScaleY = useTransform(pull, [0, 64, 120], [0.7, 1, 1.25]);
  const cellScaleX = useTransform(pull, [0, 64, 120], [0.7, 1, 0.9]);
  const iconRotate = useTransform(pull, [0, 120], [0, 300]);
  const zero = useMotionValue(0);

  const runRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    void animate(pull, 60, spring);
    refresh();
    setTimeout(() => {
      setRefreshing(false);
      void animate(pull, 0, softSpring);
    }, 650);
  };

  const myActions =
    ws?.swaps.filter((s) =>
      ws.isAdmin
        ? s.status === "menunggu_admin"
        : s.status === "menunggu_rekan" && s.targetId === ws.me.id,
    ).length ?? 0;

  return (
    <div className="relative mx-auto flex h-dvh w-full max-w-5xl flex-col">
      <header className="glass absolute inset-x-3 top-3 z-30 flex items-center gap-3 rounded-xl px-3 py-2 shadow-soft">
        <Logo />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold leading-tight text-primary">ShiftKu</p>
          <p className="truncate text-xs text-muted-foreground">{ws?.workspace.name ?? "Memuat…"}</p>
        </div>
        <button
          type="button"
          onClick={runRefresh}
          className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
        >
          <RefreshCw
            className={cn("size-4", refreshing && "animate-spin motion-reduce:animate-none")}
            aria-hidden
          />
          Muat ulang
        </button>
      </header>

      <main
        ref={scrollRef}
        className="relative flex-1 overflow-y-auto overscroll-y-contain px-4 pb-32 pt-24"
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (!refreshing && t && (scrollRef.current?.scrollTop ?? 0) <= 0) startY.current = t.clientY;
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (startY.current === null || !t) return;
          const dy = t.clientY - startY.current;
          pull.set(dy > 0 ? Math.min(120, dy * 0.45) : 0);
        }}
        onTouchEnd={() => {
          if (startY.current === null) return;
          startY.current = null;
          if (pull.get() >= 64) runRefresh();
          else void animate(pull, 0, softSpring);
        }}
      >
        <motion.div
          aria-hidden={!refreshing}
          style={{ opacity: cellOpacity }}
          className="pointer-events-none absolute inset-x-0 top-20 z-10 flex flex-col items-center gap-1"
        >
          <motion.span
            style={{ scaleY: cellScaleY, scaleX: cellScaleX }}
            className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-soft"
          >
            <motion.span style={{ rotate: refreshing ? 0 : iconRotate }} className="flex">
              <RefreshCw className={cn("size-4", refreshing && "animate-spin motion-reduce:animate-none")} />
            </motion.span>
          </motion.span>
          <span className="text-xs font-semibold text-muted-foreground">
            {refreshing ? "Memuat data terbaru…" : armed ? "Lepas untuk memuat ulang" : "Tarik untuk memuat ulang"}
          </span>
        </motion.div>

        <motion.div style={{ y: reduce ? zero : pull }}>
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={softSpring}
          >
            {children}
          </motion.div>
        </motion.div>
      </main>

      <nav
        aria-label="Navigasi utama"
        className="glass pb-safe absolute inset-x-3 bottom-3 z-30 mx-auto flex max-w-md justify-between gap-1 rounded-xl px-2 pt-2 shadow-lift"
      >
        {NAV.map((item) => {
          const active = pathname.startsWith(item.to);
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? "page" : undefined}
              className="relative flex min-h-14 min-w-14 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 focus-visible:outline-2 focus-visible:outline-ring"
            >
              {active && (
                <motion.span
                  layoutId="nav-pill"
                  transition={spring}
                  className="absolute inset-0 rounded-lg bg-primary"
                />
              )}
              <span className="relative">
                <Icon
                  className={cn("size-5", active ? "text-primary-foreground" : "text-foreground")}
                  aria-hidden
                />
                {item.to === "/swaps" && myActions > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                    {myActions}
                    <span className="sr-only"> perlu tindakan Anda</span>
                  </span>
                )}
              </span>
              <span
                className={cn(
                  "relative text-[11px] font-semibold",
                  active ? "text-primary-foreground" : "text-foreground",
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
