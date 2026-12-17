import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  applySwap,
  canCompleteTask,
  duplicatePreviousWeek,
  isEmail,
  isPasswordValid,
  makeWorkspaceCode,
  shiftError,
  swapConflict,
  toISODate,
  validateSwapRequest,
} from "./logic";
import { buildSeed, DATA_VERSION } from "./seed";
import { toast } from "./toast";
import type { AppData, Division, Priority, ShiftType, User } from "./types";

const DATA_KEY = "shiftku:data:v1";
const SESSION_KEY = "shiftku:session:v1";

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function persist(data: AppData) {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
  } catch {
    toast(
      "Penyimpanan perangkat penuh, jadi perubahan terakhir belum tersimpan. Batalkan centang tugas berfoto lama di menu Tugas, lalu coba lagi.",
      "error",
    );
  }
}

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export interface RegisterInput {
  mode: "join" | "create";
  name: string;
  email: string;
  password: string;
  code: string;
  workspaceName: string;
}
export type RegisterField = "name" | "email" | "password" | "code" | "workspaceName";

interface Actions {
  checkLogin(email: string, password: string): { userId: string } | { errors: FieldErrors<"email" | "password"> };
  loginAs(userId: string): boolean;
  logout(): void;
  register(input: RegisterInput): FieldErrors<RegisterField> | null;
  resetCode(): string | null;
  approveMember(userId: string, division: Division): void;
  rejectMember(userId: string): void;
  removeMember(userId: string): void;
  addAnnouncement(input: { title: string; body: string; priority: Priority }): void;
  deleteAnnouncement(id: string): void;
  markRead(id: string): void;
  saveShift(draft: { date: string; type: ShiftType; userId: string }, editId?: string): string | null;
  deleteShift(id: string): void;
  duplicateLastWeek(weekStart: string): number;
  completeTask(id: string, photo: string | null): string | null;
  uncompleteTask(id: string): void;
  addTask(input: { title: string; shift: ShiftType; division: Division; requirePhoto: boolean }): void;
  deleteTask(id: string): void;
  resetTasks(): void;
  requestSwap(myShiftId: string, targetShiftId: string, reason: string): string | null;
  respondSwap(id: string, accept: boolean): void;
  decideSwap(id: string, approve: boolean): string | null;
  cancelSwap(id: string): void;
  resetDemo(): void;
}

interface StoreValue {
  hydrated: boolean;
  data: AppData | null;
  me: User | null;
  today: string;
  refreshKey: number;
  refresh(): void;
  actions: Actions;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [today, setToday] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const dataRef = useRef<AppData | null>(null);
  const sessionRef = useRef<string | null>(null);

  // Browser storage is read after the first render so server and client markup match.
  useEffect(() => {
    const t = toISODate(new Date());
    let loaded: AppData | null = null;
    let session: string | null = null;
    try {
      const raw = localStorage.getItem(DATA_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppData;
        if (parsed.version === DATA_VERSION) loaded = parsed;
      }
      session = localStorage.getItem(SESSION_KEY);
    } catch {
      loaded = null;
    }
    const initial = loaded ?? buildSeed(t);
    dataRef.current = initial;
    sessionRef.current = session;
    setData(initial);
    setSessionId(session);
    setToday(t);
    if (!loaded) persist(initial);
  }, []);

  const commit = useCallback((fn: (d: AppData) => AppData) => {
    const cur = dataRef.current;
    if (!cur) return;
    const next = fn(cur);
    dataRef.current = next;
    setData(next);
    persist(next);
  }, []);

  const setSession = useCallback((id: string | null) => {
    sessionRef.current = id;
    setSessionId(id);
    try {
      if (id) localStorage.setItem(SESSION_KEY, id);
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // The session simply won't survive a reload.
    }
  }, []);

  const actions = useMemo<Actions>(() => {
    const cur = () => dataRef.current;
    const meNow = () => cur()?.users.find((u) => u.id === sessionRef.current) ?? null;

    return {
      checkLogin(email, password) {
        const d = cur();
        const mail = email.trim().toLowerCase();
        if (!mail) return { errors: { email: "Isi email kerja Anda terlebih dahulu." } };
        if (!isEmail(mail)) {
          return { errors: { email: "Format email belum lengkap. Contoh yang benar: nama@kafe.id" } };
        }
        const user = d?.users.find((u) => u.email.toLowerCase() === mail);
        if (!user) {
          return {
            errors: {
              email: "Email ini belum terdaftar di ShiftKu. Periksa ejaannya atau daftar akun baru.",
            },
          };
        }
        if (!password) return { errors: { password: "Isi kata sandi Anda untuk masuk." } };
        if (user.password !== password) {
          return {
            errors: {
              password: "Kata sandi tidak cocok dengan email ini. Ketik ulang pelan-pelan, perhatikan huruf besar dan angka.",
            },
          };
        }
        return { userId: user.id };
      },
      loginAs(userId) {
        if (!cur()?.users.some((u) => u.id === userId)) return false;
        setSession(userId);
        return true;
      },
      logout() {
        setSession(null);
      },
      register(input) {
        const d = cur();
        if (!d) return { name: "Aplikasi masih memuat data. Tunggu sebentar lalu tekan Daftar lagi." };
        const errors: FieldErrors<RegisterField> = {};
        const name = input.name.trim();
        const email = input.email.trim().toLowerCase();
        if (name.length < 3) errors.name = "Tulis nama lengkap Anda, minimal 3 huruf, agar rekan mengenali Anda.";
        if (!isEmail(email)) errors.email = "Format email belum lengkap. Contoh yang benar: nama@kafe.id";
        else if (d.users.some((u) => u.email.toLowerCase() === email)) {
          errors.email = "Email ini sudah terdaftar. Masuk dengan email tersebut atau gunakan email lain.";
        }
        if (!isPasswordValid(input.password)) {
          errors.password = "Kata sandi belum memenuhi ketiga syarat di bawah. Lengkapi dulu yang belum tercentang.";
        }
        const code = input.code.trim().toUpperCase();
        const workspace = d.workspaces.find((w) => w.code === code);
        if (input.mode === "join" && !workspace) {
          errors.code = code
            ? "Kode ruang tidak ditemukan. Periksa kembali kombinasi huruf dari atasan Anda."
            : "Isi Kode Ruang yang diberikan atasan Anda, contohnya KOPI-MKS26.";
        }
        const workspaceName = input.workspaceName.trim();
        if (input.mode === "create" && workspaceName.length < 3) {
          errors.workspaceName = "Tulis nama kafe atau toko Anda, minimal 3 huruf.";
        }
        if (Object.keys(errors).length > 0) return errors;

        const userId = uid("u");
        if (input.mode === "join" && workspace) {
          commit((s) => ({
            ...s,
            users: [
              ...s.users,
              {
                id: userId,
                workspaceId: workspace.id,
                name,
                email,
                password: input.password,
                role: "client",
                status: "pending",
                division: null,
                title: "Menunggu persetujuan",
              },
            ],
          }));
        } else {
          const wid = uid("ws");
          commit((s) => ({
            ...s,
            workspaces: [
              ...s.workspaces,
              { id: wid, name: workspaceName, code: makeWorkspaceCode(workspaceName, Date.now()) },
            ],
            users: [
              ...s.users,
              {
                id: userId,
                workspaceId: wid,
                name,
                email,
                password: input.password,
                role: "admin",
                status: "active",
                division: null,
                title: "Owner / Supervisor",
              },
            ],
          }));
        }
        setSession(userId);
        return null;
      },
      resetCode() {
        const me = meNow();
        const d = cur();
        const ws = d?.workspaces.find((w) => w.id === me?.workspaceId);
        if (!me || !ws || me.role !== "admin") return null;
        const code = makeWorkspaceCode(ws.name, Date.now() + Math.random() * 1e6);
        commit((s) => ({
          ...s,
          workspaces: s.workspaces.map((w) => (w.id === ws.id ? { ...w, code } : w)),
        }));
        return code;
      },
      approveMember(userId, division) {
        commit((s) => ({
          ...s,
          users: s.users.map((u) =>
            u.id === userId ? { ...u, status: "active", division, title: division } : u,
          ),
        }));
      },
      rejectMember(userId) {
        commit((s) => ({ ...s, users: s.users.filter((u) => u.id !== userId) }));
      },
      removeMember(userId) {
        commit((s) => ({
          ...s,
          users: s.users.filter((u) => u.id !== userId),
          shifts: s.shifts.filter((x) => x.userId !== userId),
          swaps: s.swaps.filter((x) => x.requesterId !== userId && x.targetId !== userId),
          announcements: s.announcements.map((a) => ({
            ...a,
            readBy: a.readBy.filter((id) => id !== userId),
          })),
        }));
      },
      addAnnouncement(input) {
        const me = meNow();
        if (!me) return;
        commit((s) => ({
          ...s,
          announcements: [
            {
              id: uid("an"),
              workspaceId: me.workspaceId,
              title: input.title.trim(),
              body: input.body.trim(),
              priority: input.priority,
              createdAt: new Date().toISOString(),
              readBy: [],
            },
            ...s.announcements,
          ],
        }));
      },
      deleteAnnouncement(id) {
        commit((s) => ({ ...s, announcements: s.announcements.filter((a) => a.id !== id) }));
      },
      markRead(id) {
        const me = meNow();
        if (!me) return;
        commit((s) => ({
          ...s,
          announcements: s.announcements.map((a) =>
            a.id === id && !a.readBy.includes(me.id) ? { ...a, readBy: [...a.readBy, me.id] } : a,
          ),
        }));
      },
      saveShift(draft, editId) {
        const me = meNow();
        const d = cur();
        if (!me || !d) return "Sesi Anda berakhir. Masuk lagi untuk mengubah jadwal.";
        const scoped = d.shifts.filter((s) => s.workspaceId === me.workspaceId);
        const err = shiftError(scoped, d.users, draft, editId);
        if (err) return err;
        commit((s) => ({
          ...s,
          shifts: editId
            ? s.shifts.map((x) => (x.id === editId ? { ...x, ...draft } : x))
            : [...s.shifts, { id: uid("sh"), workspaceId: me.workspaceId, ...draft }],
        }));
        return null;
      },
      deleteShift(id) {
        commit((s) => ({
          ...s,
          shifts: s.shifts.filter((x) => x.id !== id),
          swaps: s.swaps.filter(
            (x) =>
              !(
                (x.requesterShiftId === id || x.targetShiftId === id) &&
                (x.status === "menunggu_rekan" || x.status === "menunggu_admin")
              ),
          ),
        }));
      },
      duplicateLastWeek(weekStart) {
        const me = meNow();
        const d = cur();
        if (!me || !d) return 0;
        const scoped = d.shifts.filter((s) => s.workspaceId === me.workspaceId);
        const added = duplicatePreviousWeek(scoped, weekStart, () => uid("sh"));
        if (added.length > 0) commit((s) => ({ ...s, shifts: [...s.shifts, ...added] }));
        return added.length;
      },
      completeTask(id, photo) {
        const me = meNow();
        const task = cur()?.tasks.find((t) => t.id === id);
        if (!me || !task) return "Tugas ini sudah dihapus admin. Muat ulang halaman untuk melihat daftar terbaru.";
        if (!canCompleteTask(task, photo)) {
          return "Tugas ini wajib menyertakan foto bukti. Unggah fotonya dulu sebelum menandai selesai.";
        }
        commit((s) => ({
          ...s,
          tasks: s.tasks.map((t) =>
            t.id === id ? { ...t, doneAt: new Date().toISOString(), doneBy: me.id, photo } : t,
          ),
        }));
        return null;
      },
      uncompleteTask(id) {
        commit((s) => ({
          ...s,
          tasks: s.tasks.map((t) =>
            t.id === id ? { ...t, doneAt: null, doneBy: null, photo: null } : t,
          ),
        }));
      },
      addTask(input) {
        const me = meNow();
        if (!me) return;
        commit((s) => ({
          ...s,
          tasks: [
            ...s.tasks,
            {
              id: uid("tk"),
              workspaceId: me.workspaceId,
              title: input.title.trim(),
              shift: input.shift,
              division: input.division,
              requirePhoto: input.requirePhoto,
              doneAt: null,
              doneBy: null,
              photo: null,
            },
          ],
        }));
      },
      deleteTask(id) {
        commit((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));
      },
      resetTasks() {
        const me = meNow();
        if (!me) return;
        commit((s) => ({
          ...s,
          tasks: s.tasks.map((t) =>
            t.workspaceId === me.workspaceId ? { ...t, doneAt: null, doneBy: null, photo: null } : t,
          ),
        }));
      },
      requestSwap(myShiftId, targetShiftId, reason) {
        const me = meNow();
        const d = cur();
        if (!me || !d) return "Sesi Anda berakhir. Masuk lagi untuk mengajukan tukar shift.";
        const scoped = d.shifts.filter((s) => s.workspaceId === me.workspaceId);
        const err = validateSwapRequest(scoped, d.users, myShiftId, targetShiftId, toISODate(new Date()));
        if (err) return err;
        const target = scoped.find((s) => s.id === targetShiftId);
        if (!target) return "Pilih shift rekan yang ingin Anda ambil.";
        const dup = d.swaps.some(
          (x) =>
            (x.status === "menunggu_rekan" || x.status === "menunggu_admin") &&
            [x.requesterShiftId, x.targetShiftId].some((id) => id === myShiftId || id === targetShiftId),
        );
        if (dup) {
          return "Salah satu shift ini masih ada di pengajuan tukar lain yang belum selesai. Tunggu keputusannya atau tarik pengajuan lama dulu.";
        }
        commit((s) => ({
          ...s,
          swaps: [
            {
              id: uid("sw"),
              workspaceId: me.workspaceId,
              requesterId: me.id,
              requesterShiftId: myShiftId,
              targetId: target.userId,
              targetShiftId,
              reason: reason.trim(),
              status: "menunggu_rekan",
              createdAt: new Date().toISOString(),
            },
            ...s.swaps,
          ],
        }));
        return null;
      },
      respondSwap(id, accept) {
        commit((s) => ({
          ...s,
          swaps: s.swaps.map((x) =>
            x.id === id && x.status === "menunggu_rekan"
              ? { ...x, status: accept ? "menunggu_admin" : "ditolak_rekan" }
              : x,
          ),
        }));
      },
      decideSwap(id, approve) {
        const d = cur();
        const swap = d?.swaps.find((x) => x.id === id);
        if (!d || !swap || swap.status !== "menunggu_admin") {
          return "Pengajuan ini sudah diproses atau ditarik. Muat ulang halaman untuk melihat status terbaru.";
        }
        if (approve) {
          const scoped = d.shifts.filter((s) => s.workspaceId === swap.workspaceId);
          const err = swapConflict(scoped, d.users, swap.requesterShiftId, swap.targetShiftId);
          if (err) return err;
        }
        commit((s) => ({
          ...s,
          shifts: approve ? applySwap(s.shifts, swap.requesterShiftId, swap.targetShiftId) : s.shifts,
          swaps: s.swaps.map((x) =>
            x.id === id ? { ...x, status: approve ? "disetujui" : "ditolak_admin" } : x,
          ),
        }));
        return null;
      },
      cancelSwap(id) {
        commit((s) => ({ ...s, swaps: s.swaps.filter((x) => x.id !== id) }));
      },
      resetDemo() {
        const seed = buildSeed(toISODate(new Date()));
        const me = meNow();
        commit(() => seed);
        if (me && !seed.users.some((u) => u.id === me.id)) setSession(null);
      },
    };
  }, [commit, setSession]);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  const value = useMemo<StoreValue>(
    () => ({
      hydrated: data !== null,
      data,
      me: data?.users.find((u) => u.id === sessionId) ?? null,
      today,
      refreshKey,
      refresh,
      actions,
    }),
    [data, sessionId, today, refreshKey, refresh, actions],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

/** Everything the signed-in person may see: only rows of their own workspace. */
export function useWs() {
  const { data, me, today } = useStore();
  return useMemo(() => {
    if (!data || !me) return null;
    const wid = me.workspaceId;
    const workspace = data.workspaces.find((w) => w.id === wid);
    if (!workspace) return null;
    const users = data.users.filter((u) => u.workspaceId === wid);
    return {
      me,
      today,
      workspace,
      users,
      isAdmin: me.role === "admin",
      staff: users.filter((u) => u.role === "client" && u.status === "active"),
      pending: users.filter((u) => u.status === "pending"),
      announcements: data.announcements
        .filter((a) => a.workspaceId === wid)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      shifts: data.shifts.filter((s) => s.workspaceId === wid),
      tasks: data.tasks.filter((t) => t.workspaceId === wid),
      swaps: data.swaps
        .filter((s) => s.workspaceId === wid)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      userById: (id: string | null) => users.find((u) => u.id === id),
    };
  }, [data, me, today]);
}

export type Ws = NonNullable<ReturnType<typeof useWs>>;

/** Short simulated load on page open and on refresh, so skeletons are visible. */
export function usePageReady(): boolean {
  const { hydrated, refreshKey } = useStore();
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 550);
    return () => clearTimeout(t);
  }, [refreshKey]);
  return hydrated && !loading;
}
