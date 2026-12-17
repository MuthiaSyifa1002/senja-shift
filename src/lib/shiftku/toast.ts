export type ToastTone = "success" | "error" | "info";
export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

const listeners = new Set<(t: ToastItem) => void>();
let counter = 0;

export function toast(message: string, tone: ToastTone = "success") {
  counter += 1;
  const item: ToastItem = { id: counter, message, tone };
  listeners.forEach((l) => l(item));
}

export function onToast(listener: (t: ToastItem) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function copyText(text: string, successMessage: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(successMessage);
  } catch {
    toast(
      "Browser menolak akses salin otomatis. Izinkan akses clipboard di pengaturan browser, lalu coba lagi.",
      "error",
    );
  }
}
