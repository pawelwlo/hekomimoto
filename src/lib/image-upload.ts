export const MAX_IMAGE_FILES = 6;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export type ImageRejectReason = "wrongType" | "tooLarge" | "tooMany";

export type ImageReject = {
  name: string;
  reason: ImageRejectReason;
};

export type ImagePickResult = {
  accepted: File[];
  rejected: ImageReject[];
};

/** Validate newly picked files against current selection limits. */
export function pickImageFiles(
  incoming: FileList | File[] | null,
  alreadySelected: number,
  options?: {
    maxFiles?: number;
    maxBytes?: number;
  },
): ImagePickResult {
  if (!incoming) return { accepted: [], rejected: [] };

  const maxFiles = options?.maxFiles ?? MAX_IMAGE_FILES;
  const maxBytes = options?.maxBytes ?? MAX_IMAGE_BYTES;
  const list = Array.from(incoming instanceof FileList ? incoming : incoming);
  const accepted: File[] = [];
  const rejected: ImageReject[] = [];
  let selected = alreadySelected;

  for (const file of list) {
    if (!file.type.startsWith("image/")) {
      rejected.push({ name: file.name || "file", reason: "wrongType" });
      continue;
    }
    if (file.size > maxBytes) {
      rejected.push({ name: file.name || "file", reason: "tooLarge" });
      continue;
    }
    if (selected >= maxFiles) {
      rejected.push({ name: file.name || "file", reason: "tooMany" });
      continue;
    }
    accepted.push(file);
    selected += 1;
  }

  return { accepted, rejected };
}
