import { SHIFT_HOURS, SHIFT_TYPES } from "./types";
import type { Announcement, Shift, ShiftType, Task, User } from "./types";

// ---------- Dates (local time, ISO day strings) ----------
const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function toISODate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function addDays(iso: string, n: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function weekDates(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function dayName(iso: string): string {
  return DAY_NAMES[parseISODate(iso).getDay()] ?? "";
}

export function formatDate(iso: string): string {
  const d = parseISODate(iso);
  return `${dayName(iso)}, ${d.getDate()} ${MONTHS[d.getMonth()] ?? ""}`;
}

export function formatShortDate(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()] ?? ""}`;
}

export function formatTime(isoDateTime: string): string {
  const d = new Date(isoDateTime);
  return `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
}

export function firstName(name: string): string {
  return name.split(" ")[0] ?? name;
}

export function initials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

// ---------- Password rules (shown live while typing) ----------
export interface PasswordRule {
  id: "length" | "letter" | "digit";
  label: string;
  ok: boolean;
}

export function passwordRules(pw: string): PasswordRule[] {
  return [
    { id: "length", label: "Minimal 8 karakter", ok: pw.length >= 8 },
    { id: "letter", label: "Mengandung huruf", ok: /[A-Za-z]/.test(pw) },
    { id: "digit", label: "Mengandung angka", ok: /\d/.test(pw) },
  ];
}

export function isPasswordValid(pw: string): boolean {
  return passwordRules(pw).every((r) => r.ok);
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function makeWorkspaceCode(name: string, seed: number): string {
  const letters = name.toUpperCase().replace(/[^A-Z]/g, "").padEnd(4, "X").slice(0, 4);
  const tail = Math.abs(Math.floor(seed)).toString(36).toUpperCase().padStart(5, "0").slice(-5);
  return `${letters}-${tail}`;
}

// ---------- Schedule ----------
export function shiftError(
  shifts: Shift[],
  users: User[],
  draft: { date: string; type: ShiftType; userId: string },
  ignoreId?: string,
): string | null {
  const user = users.find((u) => u.id === draft.userId);
  if (!user) return "Pilih karyawan yang akan bertugas di shift ini.";
  if (!draft.date) return "Pilih tanggal shift terlebih dahulu.";
  const clash = shifts.find(
    (s) => s.userId === draft.userId && s.date === draft.date && s.id !== ignoreId,
  );
  if (clash) {
    return `${firstName(user.name)} sudah dijadwalkan shift ${clash.type} pada ${formatDate(draft.date)}. Pilih karyawan atau tanggal lain.`;
  }
  return null;
}

/** Copies every shift from the 7 days before `weekStart` into the week starting at `weekStart`. */
export function duplicatePreviousWeek(
  shifts: Shift[],
  weekStart: string,
  makeId: () => string,
): Shift[] {
  const prevDates = new Set(weekDates(addDays(weekStart, -7)));
  const added: Shift[] = [];
  for (const s of shifts) {
    if (!prevDates.has(s.date)) continue;
    const date = addDays(s.date, 7);
    const taken = [...shifts, ...added].some((x) => x.userId === s.userId && x.date === date);
    if (!taken) added.push({ ...s, id: makeId(), date });
  }
  return added;
}

export function scheduleToWhatsApp(
  workspaceName: string,
  dates: string[],
  shifts: Shift[],
  users: User[],
): string {
  const first = dates[0];
  const last = dates[dates.length - 1];
  const lines: string[] = [`*Jadwal Shift ${workspaceName}*`];
  if (first && last) lines.push(`${formatShortDate(first)} – ${formatShortDate(last)}`);
  for (const date of dates) {
    lines.push("", `*${formatDate(date)}*`);
    const dayShifts = shifts.filter((s) => s.date === date);
    if (dayShifts.length === 0) {
      lines.push("• Belum ada jadwal");
      continue;
    }
    for (const type of SHIFT_TYPES) {
      const people = dayShifts
        .filter((s) => s.type === type)
        .map((s) => {
          const u = users.find((x) => x.id === s.userId);
          return u ? `${firstName(u.name)} (${u.division ?? "Admin"})` : null;
        })
        .filter((x): x is string => x !== null);
      if (people.length > 0) lines.push(`• ${type} (${SHIFT_HOURS[type]}): ${people.join(", ")}`);
    }
  }
  return lines.join("\n");
}

// ---------- Shift swaps ----------
/** A swap clashes when either person would end up with two shifts on one day. */
export function swapConflict(
  shifts: Shift[],
  users: User[],
  aId: string,
  bId: string,
): string | null {
  const a = shifts.find((s) => s.id === aId);
  const b = shifts.find((s) => s.id === bId);
  if (!a || !b) {
    return "Salah satu jadwal dalam pengajuan ini sudah dihapus atau diubah. Minta karyawan mengajukan ulang.";
  }
  const ua = users.find((u) => u.id === a.userId);
  const ub = users.find((u) => u.id === b.userId);
  if (!ua || !ub) return "Salah satu karyawan sudah tidak ada di ruang kerja ini.";
  if (a.userId === b.userId) {
    return "Kedua shift ini milik orang yang sama. Pilih shift milik rekan lain.";
  }
  if (a.date === b.date && a.type === b.type) {
    return "Kedua shift ini ada di hari dan jam yang sama, jadi tidak ada yang perlu ditukar.";
  }
  if (shifts.some((s) => s.userId === a.userId && s.date === b.date && s.id !== a.id)) {
    return `${firstName(ua.name)} sudah punya shift lain pada ${formatDate(b.date)}, jadi jadwalnya akan bentrok. Pilih hari lain.`;
  }
  if (shifts.some((s) => s.userId === b.userId && s.date === a.date && s.id !== b.id)) {
    return `${firstName(ub.name)} sudah punya shift lain pada ${formatDate(a.date)}, jadi jadwalnya akan bentrok. Pilih hari lain.`;
  }
  return null;
}

/** Rules for a new request: same division, not in the past, no clash. */
export function validateSwapRequest(
  shifts: Shift[],
  users: User[],
  myShiftId: string,
  targetShiftId: string,
  today: string,
): string | null {
  const a = shifts.find((s) => s.id === myShiftId);
  const b = shifts.find((s) => s.id === targetShiftId);
  if (!a) return "Pilih shift Anda yang ingin ditukar.";
  if (!b) return "Pilih shift rekan yang ingin Anda ambil.";
  const ua = users.find((u) => u.id === a.userId);
  const ub = users.find((u) => u.id === b.userId);
  if (ua && ub && ua.division !== ub.division) {
    return `Tukar shift hanya bisa dengan rekan satu divisi. ${firstName(ub.name)} ada di divisi ${ub.division ?? "lain"}, sedangkan Anda di ${ua.division ?? "lain"}.`;
  }
  if (a.date < today || b.date < today) {
    return "Shift yang sudah lewat tidak bisa ditukar. Pilih shift hari ini atau setelahnya.";
  }
  return swapConflict(shifts, users, myShiftId, targetShiftId);
}

/** Shifts a requester may ask for in exchange for `myShiftId`. */
export function eligibleSwapTargets(
  shifts: Shift[],
  users: User[],
  myShiftId: string,
  today: string,
): Shift[] {
  return shifts
    .filter((s) => validateSwapRequest(shifts, users, myShiftId, s.id, today) === null)
    .sort((x, y) => x.date.localeCompare(y.date));
}

/** The two people trade places: each shift keeps its day and hours, the owner changes. */
export function applySwap(shifts: Shift[], aId: string, bId: string): Shift[] {
  const a = shifts.find((s) => s.id === aId);
  const b = shifts.find((s) => s.id === bId);
  if (!a || !b) return shifts;
  return shifts.map((s) => {
    if (s.id === aId) return { ...s, userId: b.userId };
    if (s.id === bId) return { ...s, userId: a.userId };
    return s;
  });
}

// ---------- Daily SOP tasks ----------
/** A staff member sees the tasks of their division, for the shifts they work today. */
export function tasksForUser(tasks: Task[], user: User, todayShiftTypes: ShiftType[]): Task[] {
  if (user.role === "admin") return tasks;
  const mine = tasks.filter((t) => t.division === user.division);
  if (todayShiftTypes.length === 0) return mine;
  return mine.filter((t) => todayShiftTypes.includes(t.shift));
}

/** "Wajib Foto" tasks cannot be ticked without photo proof. */
export function canCompleteTask(task: Task, photo: string | null): boolean {
  return !task.requirePhoto || Boolean(photo);
}

export function percent(done: number, total: number): number {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}

export function readCount(a: Announcement, staff: User[]): number {
  return staff.filter((u) => a.readBy.includes(u.id)).length;
}
