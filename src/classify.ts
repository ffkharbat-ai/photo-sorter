import { UNSORTED_ID } from "./categories";

export interface PhotoFacts {
  mimeType: string;
  width: number;
  height: number;
  /** True when the file carries a camera Make/Model in its EXIF data. */
  hasCameraExif: boolean;
}

/** Native iPhone/iPad screen resolutions, stored as "short x long". */
const SCREEN_SIZES = new Set([
  "640x1136", "750x1334", "828x1792", "1125x2436", "1170x2532", "1179x2556",
  "1206x2622", "1242x2208", "1242x2688", "1284x2778", "1290x2796", "1320x2868",
  "1080x1920", "1536x2048", "1668x2224", "1668x2388", "1640x2360", "2048x2732",
]);

export function isScreenSize(width: number, height: number): boolean {
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  return SCREEN_SIZES.has(`${short}x${long}`);
}

/**
 * Browsers can't read iOS's "screenshot" flag, so infer it:
 * - iPhone cameras never write PNG, so a PNG with a phone-like shape is a screenshot.
 * - Any image with an exact device screen size and no camera EXIF is a screenshot.
 */
export function looksLikeScreenshot(f: PhotoFacts): boolean {
  if (f.hasCameraExif) return false;
  if (isScreenSize(f.width, f.height)) return true;
  if (f.mimeType === "image/png") {
    const ratio = Math.min(f.width, f.height) / Math.max(f.width, f.height);
    return ratio >= 0.44 && ratio <= 0.78 && Math.min(f.width, f.height) >= 600;
  }
  return false;
}

/** Returns the category id for a photo. Later milestones add more detectors. */
export function classify(f: PhotoFacts): string {
  if (looksLikeScreenshot(f)) return "screenshots";
  return UNSORTED_ID;
}
