import { randomUUID } from "crypto";
import { getAdminBucket } from "@/lib/firebase-admin";

export {
  isOwnedStorageUrl,
  mediaUrlRewriteVariants,
  needsRemoteMirrorUrl,
  normalizeRemoteMediaUrl,
} from "@/lib/storage-urls";

export async function uploadFileToStorage(
  file: File,
  folder: string,
): Promise<{ url: string; path: string }> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Only image files are allowed.");
  }
  const maxBytes = 8 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error("Image is too large (max 8 MB).");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!buffer.length) {
    throw new Error("Empty image file.");
  }

  const bucket = getAdminBucket();
  const token = randomUUID();
  const safeName =
    (file.name || "image.jpg").replace(/[^a-zA-Z0-9._-]/g, "_") || "image.jpg";
  const path = `${folder.replace(/^\/+|\/+$/g, "")}/${Date.now()}-${safeName}`;
  const object = bucket.file(path);

  await object.save(buffer, {
    contentType: file.type || "image/jpeg",
    resumable: false,
    metadata: {
      cacheControl: "public, max-age=31536000, immutable",
      metadata: {
        firebaseStorageDownloadTokens: token,
      },
    },
  });

  const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
  return { url, path };
}

export async function mirrorRemoteImageToStorage(
  remoteUrl: string,
  folder: string,
): Promise<{ url: string; path: string }> {
  const { fetchWordpressUrl } = await import("@/lib/wordpress-origin");
  const res = await fetchWordpressUrl(remoteUrl, {
    headers: {
      Accept: "image/*,*/*",
      "User-Agent":
        "HekomimotoSite/1.0 (+https://hekomimoto.com; storage-mirror)",
      Referer: "https://hekomimoto.com/",
    },
    redirect: "follow",
  });
  if (!res.ok) {
    throw new Error(`Download failed (${res.status}) for ${remoteUrl}`);
  }

  const contentType = res.headers.get("content-type") || "image/jpeg";
  const buffer = Buffer.from(await res.arrayBuffer());
  if (!buffer.length) {
    throw new Error(`Empty download for ${remoteUrl}`);
  }

  let filename = "image.jpg";
  try {
    filename = new URL(remoteUrl).pathname.split("/").pop() || filename;
  } catch {
    // keep default
  }

  const bucket = getAdminBucket();
  const token = randomUUID();
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_") || "image.jpg";
  const path = `${folder.replace(/^\/+|\/+$/g, "")}/${Date.now()}-${safeName}`;
  const object = bucket.file(path);

  await object.save(buffer, {
    contentType: contentType || "image/jpeg",
    resumable: false,
    metadata: {
      cacheControl: "public, max-age=31536000, immutable",
      metadata: {
        firebaseStorageDownloadTokens: token,
      },
    },
  });

  const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
  return { url, path };
}

export async function deleteStoragePaths(paths: string[]) {
  if (!paths.length) return;
  const bucket = getAdminBucket();
  await Promise.all(
    paths.map(async (path) => {
      try {
        await bucket.file(path).delete({ ignoreNotFound: true });
      } catch (error) {
        console.error("[storage] delete failed", path, error);
      }
    }),
  );
}
