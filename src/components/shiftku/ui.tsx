import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
  type HTMLMotionProps,
} from "motion/react";
import { Check, Eye, EyeOff, LoaderCircle, X, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { initials } from "@/lib/shiftku/logic";
import { onToast, type ToastItem } from "@/lib/shiftku/toast";
import type { Division, ShiftType } from "@/lib/shiftku/types";

// One spring for the whole app; exits are always shorter than entrances.
export const spring = { type: "spring", stiffness: 420, damping: 32 } as const;
export const softSpring = { type: "spring", stiffness: 260, damping: 26 } as const;
export const quickExit = { duration: 0.14, ease: "easeIn" } as const;

export const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
};
export const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: softSpring },
  exit: { opacity: 0, scale: 0.96, transition: quickExit },
};

// ---------- Buttons ----------
export type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "inverse";
const variantCls: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground",
  secondary: "bg-secondary text-foreground",
  outline: "border border-mist bg-background text-foreground",
  ghost: "text-foreground hover:bg-secondary",
  danger: "bg-destructive text-destructive-foreground",
  inverse: "bg-background text-primary",
};

export function btnClass(variant: Variant = "primary", className?: string) {
  return cn(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50",
    variantCls[variant],
    className,
  );
}

export function Button({
  variant = "primary",
  className,
  children,
  ...props
}: HTMLMotionProps<"button"> & { variant?: Variant }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      transition={spring}
      className={btnClass(variant, className)}
      {...props}
    >
      {children}
    </motion.button>
  );
}

/** Morph: label -> loading circle -> success tick. `run` commits the change and reports success. */
export function MorphButton({
  label,
  icon: Icon,
  variant = "primary",
  validate,
  run,
  onDone,
  className,
}: {
  label: string;
  icon?: LucideIcon | undefined;
  variant?: Variant | undefined;
  validate?: (() => boolean) | undefined;
  run: () => boolean | Promise<boolean>;
  onDone?: (() => void) | undefined;
  className?: string | undefined;
}) {
  const [phase, setPhase] = useState<"idle" | "loading" | "success">("idle");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const handle = async () => {
    if (phase !== "idle") return;
    if (validate && !validate()) return;
    setPhase("loading");
    await wait(550);
    const ok = await run();
    if (!alive.current) return;
    if (!ok) {
      setPhase("idle");
      return;
    }
    setPhase("success");
    await wait(600);
    onDone?.();
    if (alive.current) setPhase("idle");
  };

  const idle = phase === "idle";
  return (
    <div className={cn("flex justify-center", className)}>
      <motion.button
        type="button"
        layout
        onClick={handle}
        aria-busy={phase === "loading"}
        transition={spring}
        style={{ borderRadius: idle ? 12 : 24 }}
        className={cn(
          "flex h-12 items-center justify-center overflow-hidden text-sm font-semibold",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          variantCls[variant],
          idle ? "w-full px-5" : "w-12",
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {phase === "idle" && (
            <motion.span
              key="idle"
              layout="position"
              className="flex items-center gap-2 whitespace-nowrap"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.08 } }}
            >
              {Icon && <Icon className="size-4" aria-hidden />}
              {label}
            </motion.span>
          )}
          {phase === "loading" && (
            <motion.span
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.08 } }}
            >
              <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
              <span className="sr-only">Menyimpan…</span>
            </motion.span>
          )}
          {phase === "success" && (
            <motion.span
              key="success"
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.08 } }}
              transition={spring}
            >
              <Check className="size-5" aria-hidden />
              <span className="sr-only">Berhasil</span>
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
}

// ---------- Form fields (label always visible above the control) ----------
const controlCls =
  "min-h-12 w-full rounded-lg border border-input bg-background px-3.5 text-base text-foreground " +
  "focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring";

function FieldShell({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            id={`${id}-error`}
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0, transition: quickExit }}
            className="overflow-hidden text-sm font-medium text-destructive"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

interface BaseField {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
}

export function TextField({
  label,
  hint,
  error,
  value,
  onChange,
  type = "text",
  autoComplete,
  inputMode,
  trailing,
}: BaseField & {
  value: string;
  onChange: (v: string) => void;
  type?: string | undefined;
  autoComplete?: string | undefined;
  inputMode?: "text" | "email" | "numeric" | undefined;
  trailing?: ReactNode;
}) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          {...(autoComplete ? { autoComplete } : {})}
          {...(inputMode ? { inputMode } : {})}
          className={cn(controlCls, error && "border-destructive", trailing ? "pr-28" : "")}
        />
        {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
      </div>
    </FieldShell>
  );
}

export function TextArea({
  label,
  hint,
  error,
  value,
  onChange,
}: BaseField & { value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <textarea
        id={id}
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className={cn(controlCls, "py-3", error && "border-destructive")}
      />
    </FieldShell>
  );
}

export function SelectField({
  label,
  hint,
  error,
  value,
  onChange,
  options,
  emptyLabel,
}: BaseField & {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  emptyLabel?: string | undefined;
}) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className={cn(controlCls, error && "border-destructive")}
      >
        {emptyLabel && <option value="">{emptyLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

/** Spring toggle with its label always visible. */
export function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string | undefined;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-h-12 items-center justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-semibold text-foreground">
          {label}
        </label>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="flex h-11 w-16 shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-full"
      >
        <span
          className={cn(
            "flex h-8 w-14 items-center rounded-full p-1 transition-colors",
            checked ? "justify-end bg-primary" : "justify-start bg-mist",
          )}
        >
          <motion.span layout transition={spring} className="size-6 rounded-full bg-background shadow-soft" />
        </span>
      </button>
    </div>
  );
}

/** Segmented control; the active pill slides with a spring. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  const group = useId();
  return (
    <div role="group" aria-label={label} className="flex gap-1 overflow-x-auto rounded-xl bg-secondary p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className="relative min-h-11 flex-1 whitespace-nowrap rounded-lg px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring"
          >
            {active && (
              <motion.span
                layoutId={`seg-${group}`}
                transition={spring}
                className="absolute inset-0 rounded-lg bg-background shadow-soft"
              />
            )}
            <span className={cn("relative", active ? "text-primary" : "text-muted-foreground")}>
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- Display ----------
export function Card({ className, children }: { className?: string | undefined; children: ReactNode }) {
  return (
    <section className={cn("rounded-4xl border border-border bg-card p-4 shadow-soft", className)}>
      {children}
    </section>
  );
}

const divisionCls: Record<Division, string> = {
  Barista: "bg-primary text-primary-foreground",
  Kasir: "bg-foreground text-background",
  Kitchen: "border border-mist bg-secondary text-foreground",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "primary" | "danger" | "outline" | "dark" | undefined;
  className?: string | undefined;
}) {
  const tones = {
    neutral: "bg-secondary text-foreground",
    primary: "bg-primary text-primary-foreground",
    danger: "bg-destructive text-destructive-foreground",
    outline: "border border-mist text-muted-foreground",
    dark: "bg-foreground text-background",
  };
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function DivisionBadge({ division }: { division: Division | null }) {
  if (!division) return <Badge tone="outline">Admin</Badge>;
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold",
        divisionCls[division],
      )}
    >
      {division}
    </span>
  );
}

export function ShiftBadge({ type }: { type: ShiftType }) {
  return <Badge tone="outline">Shift {type}</Badge>;
}

export function Avatar({ name, className }: { name: string; className?: string | undefined }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-sm font-bold text-primary",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function Skeleton({ className }: { className?: string | undefined }) {
  return <div aria-hidden className={cn("animate-pulse rounded-lg bg-secondary motion-reduce:animate-none", className)} />;
}

/** Skeleton shaped like a real list card. */
export function SkeletonCard({ lines = 2 }: { lines?: number }) {
  return (
    <div aria-hidden className="rounded-4xl border border-border bg-card p-4 shadow-soft">
      <div className="flex items-center gap-3">
        <Skeleton className="size-11" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className={cn("h-3", i === lines - 1 ? "w-1/2" : "w-full")} />
        ))}
      </div>
    </div>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div role="status" aria-label="Memuat data" className="space-y-4">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string | undefined;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={softSpring}
      className={cn(
        "flex flex-col items-center gap-3 rounded-4xl border border-dashed border-mist px-4 py-8 text-center",
        className,
      )}
    >
      <span className="flex size-14 items-center justify-center rounded-xl bg-secondary text-primary">
        <Icon className="size-6" aria-hidden />
      </span>
      <h3 className="text-base font-bold text-foreground">{title}</h3>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      {action}
    </motion.div>
  );
}

/** Digits roll to the new value instead of snapping. */
export function RollingNumber({ value, className }: { value: number; className?: string | undefined }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => setShown(value), [value]);
  const digits = String(Math.max(0, Math.round(shown))).split("");
  if (reduce) return <span className={cn("tabular-nums", className)}>{value}</span>;
  return (
    <span className={cn("inline-flex tabular-nums", className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="inline-flex h-[1.15em] items-start overflow-hidden">
        {digits.map((d, i) => (
          <motion.span
            key={digits.length - i}
            className="flex flex-col"
            initial={{ y: "0%" }}
            animate={{ y: `${-Number(d) * 10}%` }}
            transition={{ type: "spring", stiffness: 110, damping: 20 }}
          >
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <span key={n} className="h-[1.15em] shrink-0 leading-[1.15em]">
                {n}
              </span>
            ))}
          </motion.span>
        ))}
      </span>
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
    >
      <motion.div
        className="h-full rounded-full bg-primary"
        initial={{ width: "0%" }}
        animate={{ width: `${value}%` }}
        transition={softSpring}
      />
    </div>
  );
}

// ---------- Floating panels ----------
function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
}

function Backdrop({ onClose }: { onClose: () => void }) {
  return (
    <motion.div
      aria-hidden
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: quickExit }}
      className="absolute inset-0 bg-foreground/45"
    />
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      className="flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
    >
      <X className="size-5" aria-hidden />
      <span className="sr-only">Tutup</span>
    </button>
  );
}

/** Bottom sheet: springs up, can be dragged down by its handle, leaves faster than it arrives. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const titleId = useId();
  const controls = useDragControls();
  useEscape(open, onClose);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4">
          <Backdrop onClose={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            drag="y"
            dragControls={controls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) onClose();
            }}
            initial={{ y: "100%", opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0, transition: { duration: 0.18, ease: "easeIn" } }}
            transition={softSpring}
            className="glass-strong pb-safe relative z-10 max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-4xl px-4 pt-2 shadow-lift md:rounded-4xl"
          >
            <div
              onPointerDown={(e) => controls.start(e)}
              className="flex h-6 cursor-grab touch-none items-center justify-center md:hidden"
            >
              <span className="h-1.5 w-12 rounded-full bg-mist" />
            </div>
            <div className="mb-3 flex items-center justify-between gap-3 md:mt-2">
              <h2 id={titleId} className="text-lg font-bold text-foreground">
                {title}
              </h2>
              <CloseButton onClose={onClose} />
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Detail view that grows out of the tapped card (shared element via `layoutId`). */
export function DetailOverlay({
  open,
  onClose,
  layoutId,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  layoutId: string;
  label: string;
  children: ReactNode;
}) {
  useEscape(open, onClose);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <Backdrop onClose={onClose} />
          <motion.div
            layoutId={layoutId}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            transition={softSpring}
            style={{ borderRadius: 28 }}
            className="glass-strong relative z-10 max-h-[85dvh] w-full max-w-lg overflow-y-auto p-4 shadow-lift"
          >
            <div className="absolute right-3 top-3">
              <CloseButton onClose={onClose} />
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Destructive confirmation: a specific red verb, and "Batal" to back out. */
export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
}) {
  const titleId = useId();
  useEscape(open, onClose);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <Backdrop onClose={onClose} />
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95, transition: quickExit }}
            transition={spring}
            className="glass-strong relative z-10 w-full max-w-sm rounded-4xl p-4 shadow-lift"
          >
            <h2 id={titleId} className="text-lg font-bold text-foreground">
              {title}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">{description}</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={onClose}>
                Batal
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
              >
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(
    () =>
      onToast((t) => {
        setItems((prev) => [...prev.slice(-2), t]);
        setTimeout(
          () => setItems((prev) => prev.filter((x) => x.id !== t.id)),
          t.tone === "error" ? 6000 : 3200,
        );
      }),
    [],
  );
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[70] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            layout
            role={t.tone === "error" ? "alert" : "status"}
            initial={{ opacity: 0, y: 24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, transition: quickExit }}
            transition={spring}
            className={cn(
              "glass-strong pointer-events-auto flex max-w-md items-start gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold shadow-lift",
              t.tone === "error" ? "text-destructive" : "text-foreground",
            )}
          >
            <span
              className={cn(
                "mt-1.5 size-2 shrink-0 rounded-full",
                t.tone === "error" ? "bg-destructive" : "bg-primary",
              )}
            />
            {t.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold tracking-tight text-primary">{title}</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

export function ShowPasswordButton({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={shown}
      className="flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-primary focus-visible:outline-2 focus-visible:outline-ring"
    >
      {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      {shown ? "Sembunyikan" : "Tampilkan"}
    </button>
  );
}

