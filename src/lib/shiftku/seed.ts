import { addDays, parseISODate, weekDates } from "./logic";
import type { AppData, Shift, ShiftType, SwapRequest, User } from "./types";

export const DATA_VERSION = 1;
export const DEMO_WORKSPACE_ID = "ws-kopi-senja";
export const DEMO_ADMIN_ID = "demo-raka";
export const DEMO_BARISTA_ID = "demo-budi";

function at(date: string, hour: number, minute: number): string {
  const d = parseISODate(date);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

/** Demo data for "Kopi Senja Makassar". Dates are relative to `today` so the week always looks current. */
export function buildSeed(today: string): AppData {
  const w = DEMO_WORKSPACE_ID;
  const staff = (id: string, name: string, email: string, division: User["division"]): User => ({
    id,
    workspaceId: w,
    name,
    email,
    password: "shiftku123",
    role: "client",
    status: "active",
    division,
    title: division ?? "Karyawan",
  });

  const users: User[] = [
    {
      id: DEMO_ADMIN_ID,
      workspaceId: w,
      name: "Raka Pratama",
      email: "raka@kopisenja.id",
      password: "shiftku123",
      role: "admin",
      status: "active",
      division: null,
      title: "Owner / Supervisor",
    },
    staff(DEMO_BARISTA_ID, "Budi Santoso", "budi@kopisenja.id", "Barista"),
    staff("demo-siti", "Siti Aminah", "siti@kopisenja.id", "Barista"),
    staff("demo-dina", "Dina Larasati", "dina@kopisenja.id", "Kasir"),
    staff("demo-andi", "Andi Wijaya", "andi@kopisenja.id", "Kitchen"),
    {
      ...staff("demo-fajar", "Fajar Nugroho", "fajar@kopisenja.id", null),
      status: "pending",
      title: "Menunggu persetujuan",
    },
  ];

  // Each person gets one day off a week (never Thursday); morning/afternoon alternate daily.
  const dayOff: Record<string, number> = {
    "demo-budi": 0, // Minggu
    "demo-siti": 1, // Senin
    "demo-dina": 2, // Selasa
    "demo-andi": 3, // Rabu
  };
  const dates = weekDates(today);
  const shifts: Shift[] = [];
  dates.forEach((date, i) => {
    const weekday = parseISODate(date).getDay();
    const even = i % 2 === 0;
    const plan: [string, ShiftType][] = [
      ["demo-budi", even ? "Pagi" : "Siang"],
      ["demo-siti", even ? "Siang" : "Pagi"],
      ["demo-dina", even ? "Pagi" : "Siang"],
      ["demo-andi", even ? "Siang" : "Pagi"],
    ];
    for (const [userId, type] of plan) {
      if (dayOff[userId] === weekday) continue;
      shifts.push({ id: `sh-${date}-${userId}`, workspaceId: w, date, type, userId });
    }
  });

  const thursday = dates.find((d) => parseISODate(d).getDay() === 4) ?? today;
  // A day (not Thursday) on which both Dina and Siti work.
  const dinaDay =
    dates.find((d) => {
      const wd = parseISODate(d).getDay();
      return wd !== 4 && wd !== 1 && wd !== 2;
    }) ?? today;

  const swaps: SwapRequest[] = [
    {
      id: "sw-budi-siti",
      workspaceId: w,
      requesterId: "demo-budi",
      requesterShiftId: `sh-${thursday}-demo-budi`,
      targetId: "demo-siti",
      targetShiftId: `sh-${thursday}-demo-siti`,
      reason: "Ada keperluan keluarga hari Kamis, sudah sepakat dengan Siti.",
      status: "menunggu_admin",
      createdAt: at(addDays(today, -1), 19, 40),
    },
    {
      id: "sw-dina-siti",
      workspaceId: w,
      requesterId: "demo-dina",
      requesterShiftId: `sh-${dinaDay}-demo-dina`,
      targetId: "demo-siti",
      targetShiftId: `sh-${dinaDay}-demo-siti`,
      reason: "Mau antar ibu kontrol ke dokter di jam shift saya.",
      status: "menunggu_rekan",
      createdAt: at(today, 8, 5),
    },
  ];

  const task = (
    id: string,
    title: string,
    shift: ShiftType,
    division: NonNullable<User["division"]>,
    requirePhoto: boolean,
    done?: { by: string; hour: number; minute: number },
  ) => ({
    id,
    workspaceId: w,
    title,
    shift,
    division,
    requirePhoto,
    doneAt: done ? at(today, done.hour, done.minute) : null,
    doneBy: done ? done.by : null,
    photo: null,
  });

  return {
    version: DATA_VERSION,
    workspaces: [{ id: w, name: "Kopi Senja Makassar", code: "KOPI-MKS26" }],
    users,
    announcements: [
      {
        id: "an-stok-opname",
        workspaceId: w,
        title: "Stok Opname Bulanan Jumat Malam",
        body: "Seluruh divisi wajib menghitung ulang sisa bahan baku sebelum jam closing.",
        priority: "penting",
        createdAt: at(today, 8, 30),
        readBy: ["demo-budi", "demo-dina"],
      },
      {
        id: "an-promo",
        workspaceId: w,
        title: "Promo Beli 2 Gratis 1 Kopi Susu Gula Aren",
        body: "Mulai berlaku besok pukul 14.00 WITA, pastikan stok susu dan gula aren aman.",
        priority: "penting",
        createdAt: at(addDays(today, -1), 16, 10),
        readBy: ["demo-siti"],
      },
      {
        id: "an-apron",
        workspaceId: w,
        title: "Seragam Apron Baru Tersedia",
        body: "Apron baru sudah bisa diambil di rak gudang belakang.",
        priority: "info",
        createdAt: at(addDays(today, -2), 10, 0),
        readBy: [],
      },
    ],
    shifts,
    tasks: [
      task("tk-espresso", "Kalibrasi mesin espresso", "Pagi", "Barista", false, {
        by: "demo-budi",
        hour: 7,
        minute: 12,
      }),
      task("tk-modal", "Cek uang modal kasir", "Pagi", "Kasir", true),
      task("tk-pastry", "Persiapan bahan baku & pastry", "Pagi", "Kitchen", false, {
        by: "demo-andi",
        hour: 7,
        minute: 35,
      }),
      task("tk-outdoor", "Lap meja & kursi area outdoor", "Siang", "Barista", false),
      task("tk-rekap", "Rekap laporan penjualan harian", "Siang", "Kasir", true),
      task("tk-bilas", "Tutup & bilas mesin kopi", "Siang", "Barista", true),
    ],
    swaps,
  };
}
