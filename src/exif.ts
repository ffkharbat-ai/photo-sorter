/** True if a JPEG's EXIF IFD0 has a Make (0x010F) or Model (0x0110) tag. */
export function jpegHasCameraExif(buf: ArrayBuffer): boolean {
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return false;
  let off = 2;
  while (off + 4 <= v.byteLength) {
    if (v.getUint8(off) !== 0xff) return false;
    const marker = v.getUint8(off + 1);
    const len = v.getUint16(off + 2);
    if (marker === 0xe1 && off + 10 <= v.byteLength && v.getUint32(off + 4) === 0x45786966) {
      return tiffHasMake(v, off + 10);
    }
    if (marker === 0xda) return false; // start of scan, no EXIF found
    off += 2 + len;
  }
  return false;
}

function tiffHasMake(v: DataView, base: number): boolean {
  if (base + 8 > v.byteLength) return false;
  const little = v.getUint16(base) === 0x4949;
  const ifd = base + v.getUint32(base + 4, little);
  if (ifd + 2 > v.byteLength) return false;
  const count = v.getUint16(ifd, little);
  for (let i = 0; i < count; i++) {
    const e = ifd + 2 + i * 12;
    if (e + 12 > v.byteLength) return false;
    const tag = v.getUint16(e, little);
    if (tag === 0x010f || tag === 0x0110) return true;
  }
  return false;
}

/** Reads the start of a file and decides whether it has camera EXIF. */
export async function fileHasCameraExif(file: File): Promise<boolean> {
  const head = await file.slice(0, 128 * 1024).arrayBuffer();
  if (file.type === "image/jpeg") return jpegHasCameraExif(head);
  if (file.type === "image/png") return false;
  // HEIC and others: look for an Exif block in the header.
  const text = new TextDecoder("latin1").decode(new Uint8Array(head));
  return text.includes("Exif\0\0") || text.includes("Apple");
}
