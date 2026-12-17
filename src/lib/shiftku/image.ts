/** Shrinks a photo in the browser (max 800px wide, WebP at 0.7) so proof photos don't fill device storage. */
export async function compressImage(file: File, maxWidth = 800, quality = 0.7): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File ini bukan gambar. Pilih foto JPG, PNG, atau WebP dari kamera atau galeri.");
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error("Foto ini tidak bisa dibuka. Coba ambil ulang fotonya atau pilih file lain."));
      el.src = url;
    });
    const scale = Math.min(1, maxWidth / img.naturalWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser ini tidak bisa memproses foto. Coba perbarui browser Anda.");
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const webp = canvas.toDataURL("image/webp", quality);
    return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}
