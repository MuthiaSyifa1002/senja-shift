import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, LogIn, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { Logo } from "@/components/shiftku/AppShell";
import { DemoQuickButtons } from "@/components/shiftku/DemoSwitcher";
import { Card, MorphButton, TextField, itemVariants, listVariants } from "@/components/shiftku/ui";
import { useStore } from "@/lib/shiftku/store";
import { toast } from "@/lib/shiftku/toast";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Masuk — ShiftKu" },
      {
        name: "description",
        content: "Masuk ke ruang kerja ShiftKu Anda untuk melihat jadwal shift, pengumuman, dan tugas harian.",
      },
      { property: "og:title", content: "Masuk — ShiftKu" },
      {
        property: "og:description",
        content: "Masuk ke ruang kerja ShiftKu Anda untuk melihat jadwal shift, pengumuman, dan tugas harian.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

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

function LoginPage() {
  const { hydrated, me, actions } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const pendingUser = useRef<string | null>(null);

  useEffect(() => {
    if (hydrated && me) void navigate({ to: "/dashboard", replace: true });
  }, [hydrated, me, navigate]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <motion.div variants={listVariants} initial="hidden" animate="show" className="space-y-4">
        <motion.div variants={itemVariants} className="flex items-center gap-3">
          <Logo className="size-11" />
          <div>
            <p className="text-xl font-extrabold leading-tight text-primary">ShiftKu</p>
            <p className="text-sm text-muted-foreground">Jadwal shift rapi, tanpa ribet grup WhatsApp.</p>
          </div>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card>
            <h1 className="text-2xl font-extrabold tracking-tight text-primary">Masuk ke ruang kerja</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Gunakan email dan kata sandi yang Anda daftarkan.
            </p>
            <form
              className="mt-4 space-y-4"
              noValidate
              onSubmit={(e) => e.preventDefault()}
            >
              <TextField
                label="Email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={setEmail}
                hint="Contoh: budi@kopisenja.id"
                error={errors.email}
              />
              <TextField
                label="Kata Sandi"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={setPassword}
                error={errors.password}
                trailing={<ShowPasswordButton shown={show} onToggle={() => setShow((s) => !s)} />}
              />
              <MorphButton
                label="Masuk"
                icon={LogIn}
                run={() => {
                  const result = actions.checkLogin(email, password);
                  if ("errors" in result) {
                    setErrors(result.errors);
                    return false;
                  }
                  setErrors({});
                  pendingUser.current = result.userId;
                  return true;
                }}
                onDone={() => {
                  if (pendingUser.current && actions.loginAs(pendingUser.current)) {
                    void navigate({ to: "/dashboard" });
                  }
                }}
              />
            </form>
            <p className="mt-4 text-center text-sm text-muted-foreground">
              Belum punya akun?{" "}
              <Link
                to="/register"
                className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
              >
                Daftar di sini
              </Link>
            </p>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card>
            <h2 className="text-base font-bold text-foreground">Coba cepat dengan akun demo</h2>
            <p className="mb-3 mt-1 text-sm text-muted-foreground">
              Kafe contoh: Kopi Senja Makassar. Anda bisa berganti peran kapan saja dari menu Profil.
            </p>
            <DemoQuickButtons />
            <button
              type="button"
              onClick={() => {
                actions.resetDemo();
                toast("Data demo dikembalikan seperti semula");
              }}
              className="mx-auto mt-2 flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <RotateCcw className="size-4" aria-hidden />
              Reset Data Demo
            </button>
          </Card>
        </motion.div>
      </motion.div>
    </main>
  );
}
