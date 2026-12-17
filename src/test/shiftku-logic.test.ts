import { describe, expect, it } from "vitest";

import {
  applySwap,
  canCompleteTask,
  eligibleSwapTargets,
  isPasswordValid,
  swapConflict,
  tasksForUser,
  validateSwapRequest,
} from "@/lib/shiftku/logic";
import { buildSeed } from "@/lib/shiftku/seed";
import type { Shift } from "@/lib/shiftku/types";

// 2026-12-17 is a Thursday.
const TODAY = "2026-12-17";
const seed = buildSeed(TODAY);
const shiftOf = (userId: string, date: string) =>
  seed.shifts.find((s) => s.userId === userId && s.date === date) as Shift;

describe("password rule", () => {
  it("needs at least 8 characters with both letters and digits", () => {
    expect(isPasswordValid("kopi123")).toBe(false); // 7 characters
    expect(isPasswordValid("kopisenja")).toBe(false); // no digit
    expect(isPasswordValid("12345678")).toBe(false); // no letter
    expect(isPasswordValid("kopi1234")).toBe(true);
  });
});

describe("shift swap", () => {
  it("only offers colleagues from the same division", () => {
    const budi = shiftOf("demo-budi", TODAY);
    const targets = eligibleSwapTargets(seed.shifts, seed.users, budi.id, TODAY);
    expect(targets.length).toBeGreaterThan(0);
    expect(new Set(targets.map((s) => s.userId))).toEqual(new Set(["demo-siti"]));
  });

  it("rejects a request to another division", () => {
    const budi = shiftOf("demo-budi", TODAY);
    const dina = shiftOf("demo-dina", "2026-12-18");
    expect(validateSwapRequest(seed.shifts, seed.users, budi.id, dina.id, TODAY)).toMatch(/satu divisi/);
  });

  it("blocks a swap that would give someone two shifts on one day", () => {
    const budiThu = shiftOf("demo-budi", TODAY);
    const sitiFri = shiftOf("demo-siti", "2026-12-18");
    // Budi already works Friday, so taking Siti's Friday shift would clash.
    expect(swapConflict(seed.shifts, seed.users, budiThu.id, sitiFri.id)).toMatch(/bentrok/);
  });

  it("moves each person onto the other's shift once approved", () => {
    const budi = shiftOf("demo-budi", TODAY);
    const siti = shiftOf("demo-siti", TODAY);
    expect(swapConflict(seed.shifts, seed.users, budi.id, siti.id)).toBeNull();
    const after = applySwap(seed.shifts, budi.id, siti.id);
    expect(after.find((s) => s.id === budi.id)).toMatchObject({ userId: "demo-siti", type: budi.type });
    expect(after.find((s) => s.id === siti.id)).toMatchObject({ userId: "demo-budi", type: siti.type });
  });
});

describe("daily tasks", () => {
  it("shows staff only the tasks of their division and shift", () => {
    const budi = seed.users.find((u) => u.id === "demo-budi");
    if (!budi) throw new Error("seed missing Budi");
    const titles = tasksForUser(seed.tasks, budi, ["Pagi"]).map((t) => t.title);
    expect(titles).toEqual(["Kalibrasi mesin espresso"]);
  });

  it("refuses to complete a Wajib Foto task without a photo", () => {
    const modal = seed.tasks.find((t) => t.id === "tk-modal");
    if (!modal) throw new Error("seed missing task");
    expect(canCompleteTask(modal, null)).toBe(false);
    expect(canCompleteTask(modal, "data:image/webp;base64,AAAA")).toBe(true);
  });
});
