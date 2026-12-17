// Data shapes are flat and keyed by id + workspaceId so each list maps 1:1 to a database table later.
export type Role = "admin" | "client";
export type Division = "Barista" | "Kasir" | "Kitchen";
export type ShiftType = "Pagi" | "Siang" | "Malam";
export type MemberStatus = "active" | "pending";
export type Priority = "info" | "penting";
export type SwapStatus =
  | "menunggu_rekan"
  | "menunggu_admin"
  | "disetujui"
  | "ditolak_rekan"
  | "ditolak_admin";

export const DIVISIONS: Division[] = ["Barista", "Kasir", "Kitchen"];
export const SHIFT_TYPES: ShiftType[] = ["Pagi", "Siang", "Malam"];
export const SHIFT_HOURS: Record<ShiftType, string> = {
  Pagi: "07.00–15.00",
  Siang: "14.00–22.00",
  Malam: "22.00–06.00",
};

export interface Workspace {
  id: string;
  name: string;
  code: string;
}

export interface User {
  id: string;
  workspaceId: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  status: MemberStatus;
  division: Division | null;
  title: string;
}

export interface Announcement {
  id: string;
  workspaceId: string;
  title: string;
  body: string;
  priority: Priority;
  createdAt: string;
  readBy: string[];
}

export interface Shift {
  id: string;
  workspaceId: string;
  date: string; // YYYY-MM-DD
  type: ShiftType;
  userId: string;
}

export interface Task {
  id: string;
  workspaceId: string;
  title: string;
  shift: ShiftType;
  division: Division;
  requirePhoto: boolean;
  doneAt: string | null;
  doneBy: string | null;
  photo: string | null;
}

export interface SwapRequest {
  id: string;
  workspaceId: string;
  requesterId: string;
  requesterShiftId: string;
  targetId: string;
  targetShiftId: string;
  reason: string;
  status: SwapStatus;
  createdAt: string;
}

export interface AppData {
  version: number;
  workspaces: Workspace[];
  users: User[];
  announcements: Announcement[];
  shifts: Shift[];
  tasks: Task[];
  swaps: SwapRequest[];
}
