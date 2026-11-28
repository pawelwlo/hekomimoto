const DEFAULT_ALT = "Hekomimoto PDR";

/** Fix known typos and ensure a non-empty descriptive alt for public images. */
export function normalizeImageAlt(
  alt: string | null | undefined,
  fallback: string = DEFAULT_ALT,
): string {
  const cleaned = String(alt ?? "")
    .replace(/\bprzzed\b/gi, "przed")
    .replace(/\s{2,}/g, " ")
    .trim();
  return cleaned || fallback;
}
