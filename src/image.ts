const THUMB_EDGE = 320;

export interface Decoded {
  width: number;
  height: number;
  thumb: Blob;
}

/** Decodes an image file, returns its true size and a small JPEG thumbnail. */
export async function decode(file: File): Promise<Decoded> {
  const bmp = await createImageBitmap(file);
  try {
    const { width, height } = bmp;
    const scale = Math.min(1, THUMB_EDGE / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(bmp, 0, 0, w, h);
    const thumb = await new Promise<Blob>((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(new Error("Thumbnail failed"))), "image/jpeg", 0.75),
    );
    return { width, height, thumb };
  } finally {
    bmp.close();
  }
}
