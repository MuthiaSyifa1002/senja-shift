import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check, Circle, UserPlus } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";

import { Logo } from "@/components/shiftku/AppShell";
import { DemoQuickButtons } from "@/components/shiftku/DemoSwitcher";
import { Card, MorphButton, Segmented, TextField, itemVariants, listVariants, spring } from "@/components/shiftku/ui";
import { passwordRules } from "@/lib/shiftku/logic";
import { useStore, type FieldErrors, type RegisterField } from "@/lib/shiftku/store";
import { cn } from "@/lib/utils";

import { ShowPasswordButton } from "./login";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Daftar — ShiftKu" },
      {
        name: "description",
        content: "Buat akun ShiftKu: gabung ke tim dengan Kode Ruang dari atasan, atau buat ruang kerja baru untuk kafe Anda.",
      },
      { property: "og:title", content: "Daftar — ShiftKu" },
      {
        property: "og:description",
        content: "Gabung ke tim dengan Kode Ruang dari atasan, atau buat ruang kerja baru untuk kafe Anda.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const { hydrated, me, actions } = useStore();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"join" | "create">("join");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [code, setCode] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [errors, setErrors] = useState<FieldErrors<RegisterField>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (hydrated && me && !submitting) void navigate({ to: "/dashboard", replace: true });
  }, [hydrated, me, submitting, navigate]);

  const rules = passwordRules(password);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <motion.div variants={listVariants} initial="hidden" animate="show" className="space-y-4">
        <motion.div variants={itemVariants} className="flex items-center gap-3">
          <Logo className="size-11" />
          <p className="text-xl font-extrabold text-primary">ShiftKu</p>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card>
            <h1 className="text-2xl font-extrabold tracking-tight text-primary">Buat akun baru</h1>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">
              Karyawan bergabung memakai Kode Ruang dari atasan. Pemilik usaha membuat ruang kerja baru.
            </p>
            <Segmented
              label="Jenis pendaftaran"
              value={mode}
              onChange={(v) => {
                setMode(v);
                setErrors({});
              }}
              options={[
                { value: "join", label: "Gabung Tim" },
                { value: "create", label: "Buat Ruang Kerja" },
              ]}
            />
            <form className="mt-4 space-y-4" noValidate onSubmit={(e) => e.preventDefault()}>
              <TextField
                label="Nama Lengkap"
                autoComplete="name"
                value={name}
                onChange={setName}
                error={errors.name}
              />
              <TextField
                label="Email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={setEmail}
                hint="Contoh: nama@kafe.id"
                error={errors.email}
              />
              <div className="space-y-2">
                <TextField
                  label="Kata Sandi"
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={setPassword}
                  error={errors.password}
                  trailing={<ShowPasswordButton shown={show} onToggle={() => setShow((s) => !s)} />}
                />
                <ul aria-label="Syarat kata sandi" className="grid gap-1.5 rounded-lg bg-secondary p-3">
                  {rules.map((r) => (
                    <li
                      key={r.id}
                      className={cn(
                        "flex items-center gap-2 text-sm font-medium",
                        r.ok ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      <motion.span
                        key={String(r.ok)}
                        initial={{ scale: 0.5 }}
                        animate={{ scale: 1 }}
                        transition={spring}
                        className={cn(
                          "flex size-5 items-center justify-center rounded-full",
                          r.ok ? "bg-primary text-primary-foreground" : "text-mist",
                        )}
                      >
                        {r.ok ? <Check className="size-3.5" aria-hidden /> : <Circle className="size-4" aria-hidden />}
                      </motion.span>
                      {r.label}
                      <span className="sr-only">{r.ok ? " (terpenuhi)" : " (belum terpenuhi)"}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {mode === "join" ? (
                <TextField
                  label="Kode Ruang"
                  value={code}
                  onChange={(v) => setCode(v.toUpperCase())}
                  hint="Minta kode ini ke atasan Anda. Contoh: KOPI-MKS26"
                  error={errors.code}
                />
              ) : (
                <TextField
                  label="Nama Ruang Kerja"
                  value={workspaceName}
                  onChange={setWorkspaceName}
                  hint="Nama kafe atau toko Anda. Kode Ruang dibuat otomatis setelah ini."
                  error={errors.workspaceName}
                />
              )}
              <MorphButton
                label={mode === "join" ? "Daftar & Minta Bergabung" : "Daftar & Buat Ruang Kerja"}
                icon={UserPlus}
                run={() => {
                  setSubmitting(true);
                  const result = actions.register({ mode, name, email, password, code, workspaceName });
                  if (result) {
                    setErrors(result);
                    setSubmitting(false);
                    return false;
                  }
                  setErrors({});
                  return true;
                }}
                onDone={() => void navigate({ to: "/dashboard" })}
              />
            </form>
            <p className="mt-4 text-center text-sm text-muted-foreground">
              Sudah punya akun?{" "}
              <Link
                to="/login"
                className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
              >
                Masuk
              </Link>
            </p>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card>
            <h2 className="mb-3 text-base font-bold text-foreground">Atau langsung coba akun demo</h2>
            <DemoQuickButtons />
          </Card>
        </motion.div>
      </motion.div>
    </main>
  );
}
