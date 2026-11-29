import { describe, expect, it } from "vitest";
import { classify, looksLikeScreenshot } from "../src/classify";
import { jpegHasCameraExif } from "../src/exif";

describe("classify", () => {
  it("flags iPhone-sized PNG as screenshot", () => {
    expect(classify({ mimeType: "image/png", width: 1170, height: 2532, hasCameraExif: false })).toBe("screenshots");
  });
  it("flags landscape screen size too", () => {
    expect(looksLikeScreenshot({ mimeType: "image/jpeg", width: 2532, height: 1170, hasCameraExif: false })).toBe(true);
  });
  it("flags unusual PNG with phone-like ratio", () => {
    expect(looksLikeScreenshot({ mimeType: "image/png", width: 1000, height: 2100, hasCameraExif: false })).toBe(true);
  });
  it("never flags a camera photo, even at screen size", () => {
    expect(looksLikeScreenshot({ mimeType: "image/jpeg", width: 1170, height: 2532, hasCameraExif: true })).toBe(false);
  });
  it("leaves plain JPEG without camera data unsorted", () => {
    expect(classify({ mimeType: "image/jpeg", width: 4032, height: 3024, hasCameraExif: false })).toBe("unsorted");
  });
  it("leaves a square PNG unsorted", () => {
    expect(classify({ mimeType: "image/png", width: 1080, height: 1080, hasCameraExif: false })).toBe("unsorted");
  });
});

function jpegWithMake(little: boolean): ArrayBuffer {
  const tiff = new DataView(new ArrayBuffer(8 + 2 + 12 + 4));
  tiff.setUint16(0, little ? 0x4949 : 0x4d4d);
  tiff.setUint16(2, 42, little);
  tiff.setUint32(4, 8, little);
  tiff.setUint16(8, 1, little);
  tiff.setUint16(10, 0x010f, little);
  const exif = new Uint8Array([0x45, 0x78, 0x69, 0x66, 0, 0, ...new Uint8Array(tiff.buffer)]);
  const out = new Uint8Array(2 + 2 + 2 + exif.length + 2);
  out.set([0xff, 0xd8, 0xff, 0xe1, (exif.length + 2) >> 8, (exif.length + 2) & 0xff], 0);
  out.set(exif, 6);
  out.set([0xff, 0xd9], 6 + exif.length);
  return out.buffer;
}

describe("jpegHasCameraExif", () => {
  it("detects Make tag in both byte orders", () => {
    expect(jpegHasCameraExif(jpegWithMake(true))).toBe(true);
    expect(jpegHasCameraExif(jpegWithMake(false))).toBe(true);
  });
  it("returns false for JPEG without EXIF", () => {
    expect(jpegHasCameraExif(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer)).toBe(false);
  });
  it("returns false for non-JPEG data", () => {
    expect(jpegHasCameraExif(new Uint8Array([1, 2, 3, 4, 5]).buffer)).toBe(false);
  });
});
