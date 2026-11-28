import { randomUUID } from "crypto";
import { getAdminBucket, getAdminDb } from "@/lib/firebase-admin";
import {
  localGalleryItems,
  type GalleryCategory,
} from "@/content/gallery";
import { normalizeImageAlt } from "@/lib/image-alt";
import {
  GALLERY_CATEGORIES,
  MAX_FEATURED_HOME,
  type GalleryImage,
  type GalleryImageInput,
} from "@/lib/gallery/types";

const COLLECTION = "galleryImages";

function nowIso() {
  return new Date().toISOString();
}

function asCategory(value: unknown): GalleryCategory | null {
  if (typeof value !== "string") return null;
  return (GALLERY_CATEGORIES as string[]).includes(value)
    ? (value as GalleryCategory)
    : null;
}

function asImage(id: string, data: Record<string, unknown>): GalleryImage {
  const featuredOnHome = Boolean(data.featuredOnHome);
  const featuredSortOrder =
    typeof data.featuredSortOrder === "number"
      ? data.featuredSortOrder
      : featuredOnHome
        ? typeof data.sortOrder === "number"
          ? data.sortOrder
          : 0
        : null;
  return {
    id,
    src: String(data.src ?? ""),
    fullSrc: data.fullSrc ? String(data.fullSrc) : null,
    beforeSrc: data.beforeSrc ? String(data.beforeSrc) : null,
    afterSrc: data.afterSrc ? String(data.afterSrc) : null,
    alt: normalizeImageAlt(String(data.alt ?? "")),
    sortOrder: typeof data.sortOrder === "number" ? data.sortOrder : 0,
    category: asCategory(data.category),
    featuredOnHome,
    featuredSortOrder,
    storagePaths: Array.isArray(data.storagePaths)
      ? data.storagePaths.map(String)
      : [],
    createdAt: String(data.createdAt ?? nowIso()),
    updatedAt: String(data.updatedAt ?? nowIso()),
  };
}

async function assertFeaturedSlotAvailable(
  wantFeatured: boolean,
  excludeId?: string,
) {
  if (!wantFeatured) return;
  const images = await listGalleryImages();
  const featuredCount = images.filter(
    (image) => image.featuredOnHome && image.id !== excludeId,
  ).length;
  if (featuredCount >= MAX_FEATURED_HOME) {
    throw new Error(
      `Możesz oznaczyć maksymalnie ${MAX_FEATURED_HOME} zdjęcia na stronie głównej.`,
    );
  }
}

export async function listGalleryImages(): Promise<GalleryImage[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTION).get();
  return snap.docs
    .map((doc) => asImage(doc.id, doc.data() as Record<string, unknown>))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
}

export async function getGalleryImageById(id: string) {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTION).doc(id).get();
  if (!snap.exists) return null;
  return asImage(snap.id, snap.data() as Record<string, unknown>);
}

function normalizeSrc(src: string) {
  try {
    const url = new URL(src, "https://hekomimoto.com");
    return `${url.origin}${url.pathname}`.replace(/\/$/, "");
  } catch {
    return src.split("?")[0] ?? src;
  }
}

async function seedLocalGalleryIfEmpty(): Promise<GalleryImage[]> {
  const existing = await listGalleryImages();
  if (existing.length > 0) return existing;

  const db = getAdminDb();
  const now = nowIso();
  const batch = db.batch();
  const seeded: GalleryImage[] = localGalleryItems.map((item, index) => {
    const record: GalleryImage = {
      id: item.id,
      src: item.src,
      fullSrc: item.fullSrc ?? null,
      beforeSrc: item.beforeSrc ?? null,
      afterSrc: item.afterSrc ?? null,
      alt: item.alt,
      sortOrder: index,
      category: item.category ?? null,
      featuredOnHome: index < MAX_FEATURED_HOME,
      featuredSortOrder: index < MAX_FEATURED_HOME ? index : null,
      storagePaths: [],
      createdAt: now,
      updatedAt: now,
    };
    batch.set(db.collection(COLLECTION).doc(record.id), record);
    return record;
  });
  await batch.commit();
  return seeded;
}

/** Keep local seed metadata (category + alt typos/empties) in sync on existing docs. */
async function syncLocalGalleryMetadata() {
  const db = getAdminDb();
  const batch = db.batch();
  let writes = 0;

  for (const item of localGalleryItems) {
    const ref = db.collection(COLLECTION).doc(item.id);
    const snap = await ref.get();
    if (!snap.exists) continue;
    const data = snap.data() as Record<string, unknown>;
    const patch: Record<string, unknown> = {};

    if (item.category && asCategory(data.category) !== item.category) {
      patch.category = item.category;
    }

    const currentAlt = String(data.alt ?? "");
    const normalized = normalizeImageAlt(currentAlt || item.alt, item.alt);
    if (normalized !== currentAlt) {
      patch.alt = normalized;
    }

    if (Object.keys(patch).length === 0) continue;
    batch.update(ref, { ...patch, updatedAt: nowIso() });
    writes += 1;
  }

  if (writes > 0) await batch.commit();
}

function isOwnedStorageUrl(src: string) {
  if (src.startsWith("/")) return true;
  return /firebasestorage\.googleapis\.com|storage\.googleapis\.com|\.firebasestorage\.app/i.test(
    src,
  );
}

function needsRemoteMirror(image: GalleryImage) {
  return [image.src, image.fullSrc, image.beforeSrc, image.afterSrc].some(
    (value) => Boolean(value) && !isOwnedStorageUrl(String(value)),
  );
}

async function uploadBufferToGallery(input: {
  buffer: Buffer;
  contentType: string;
  folder: string;
  filename: string;
}): Promise<{ url: string; path: string }> {
  const bucket = getAdminBucket();
  const token = randomUUID();
  const safeName =
    input.filename.replace(/[^a-zA-Z0-9._-]/g, "_") || "image.jpg";
  const path = `gallery/${input.folder}/${Date.now()}-${safeName}`;
  const object = bucket.file(path);

  await object.save(input.buffer, {
    contentType: input.contentType || "image/jpeg",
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

async function downloadRemoteImage(
  remoteUrl: string,
  folder: string,
): Promise<{ url: string; path: string }> {
  const { fetchWordpressUrl } = await import("@/lib/wordpress-origin");
  const res = await fetchWordpressUrl(remoteUrl, {
    headers: {
      Accept: "image/*,*/*",
      "User-Agent":
        "HekomimotoSite/1.0 (+https://hekomimoto.com; gallery-mirror)",
      // WP host blocks cross-origin hotlinks; same-site Referer is allowed.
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
    const pathname = new URL(remoteUrl).pathname;
    filename = pathname.split("/").pop() || filename;
  } catch {
    // keep default
  }

  return uploadBufferToGallery({
    buffer,
    contentType,
    folder,
    filename,
  });
}

async function mirrorImageFields(
  image: GalleryImage,
): Promise<GalleryImage | null> {
  if (!needsRemoteMirror(image)) return null;

  const storagePaths = [...image.storagePaths];
  let src = image.src;
  let fullSrc = image.fullSrc;
  let beforeSrc = image.beforeSrc;
  let afterSrc = image.afterSrc;

  // Prefer full-res WordPress original when mirroring the main photo.
  const mainRemote =
    fullSrc && !isOwnedStorageUrl(fullSrc)
      ? fullSrc
      : !isOwnedStorageUrl(src)
        ? src
        : null;

  if (mainRemote) {
    const uploaded = await downloadRemoteImage(mainRemote, image.id);
    storagePaths.push(uploaded.path);
    src = uploaded.url;
    fullSrc = uploaded.url;
  }

  if (beforeSrc && !isOwnedStorageUrl(beforeSrc)) {
    const uploaded = await downloadRemoteImage(beforeSrc, image.id);
    storagePaths.push(uploaded.path);
    beforeSrc = uploaded.url;
  }

  if (afterSrc && !isOwnedStorageUrl(afterSrc)) {
    const uploaded = await downloadRemoteImage(afterSrc, image.id);
    storagePaths.push(uploaded.path);
    afterSrc = uploaded.url;
  }

  const updated: GalleryImage = {
    ...image,
    src,
    fullSrc,
    beforeSrc,
    afterSrc,
    storagePaths,
    updatedAt: nowIso(),
  };

  const db = getAdminDb();
  await db.collection(COLLECTION).doc(image.id).set(updated);
  return updated;
}

/**
 * Import WordPress media into Firestore.
 * When `download` is true, files are copied into Firebase Storage immediately
 * (use for explicit admin actions). Listing uses `download: false` to stay fast.
 */
export async function importWordpressGalleryImages(options?: {
  download?: boolean;
}): Promise<{
  images: GalleryImage[];
  imported: number;
  mirrored: number;
  failed: number;
}> {
  const download = Boolean(options?.download);
  const { fetchWpGalleryItems } = await import("@/lib/wordpress");
  const wpItems = await fetchWpGalleryItems();
  const existing = await listGalleryImages();

  const byId = new Set(existing.map((image) => image.id));
  const bySrc = new Set(
    existing.flatMap((image) =>
      [image.src, image.fullSrc, image.beforeSrc, image.afterSrc]
        .filter(Boolean)
        .map((src) => normalizeSrc(String(src))),
    ),
  );

  let nextOrder =
    existing.length > 0
      ? Math.max(...existing.map((image) => image.sortOrder)) + 1
      : 0;

  let imported = 0;
  let mirrored = 0;
  let failed = 0;
  const db = getAdminDb();
  const now = nowIso();
  const pendingWrites: GalleryImage[] = [];

  for (const item of wpItems) {
    const id = `wp-${item.id}`;
    if (byId.has(id)) continue;

    const sourceUrl = item.fullSrc || item.src;
    const srcKey = normalizeSrc(item.src);
    const fullKey = item.fullSrc ? normalizeSrc(item.fullSrc) : null;
    if (bySrc.has(srcKey) || (fullKey && bySrc.has(fullKey))) continue;

    try {
      let src = item.src;
      let fullSrc = item.fullSrc ?? item.src;
      const storagePaths: string[] = [];

      if (download) {
        const uploaded = await downloadRemoteImage(sourceUrl, id);
        src = uploaded.url;
        fullSrc = uploaded.url;
        storagePaths.push(uploaded.path);
        mirrored += 1;
      }

      const record: GalleryImage = {
        id,
        src,
        fullSrc,
        beforeSrc: null,
        afterSrc: null,
        alt: normalizeImageAlt(item.alt),
        sortOrder: nextOrder,
        category: null,
        featuredOnHome: false,
        featuredSortOrder: null,
        storagePaths,
        createdAt: now,
        updatedAt: now,
      };

      if (download) {
        await db.collection(COLLECTION).doc(id).set(record);
      } else {
        pendingWrites.push(record);
      }

      imported += 1;
      byId.add(id);
      bySrc.add(srcKey);
      if (fullKey) bySrc.add(fullKey);
      bySrc.add(normalizeSrc(src));
      nextOrder += 1;
    } catch (error) {
      failed += 1;
      console.error("[gallery] WP import failed", id, sourceUrl, error);
    }
  }

  if (pendingWrites.length > 0) {
    const CHUNK = 400;
    for (let i = 0; i < pendingWrites.length; i += CHUNK) {
      const chunk = pendingWrites.slice(i, i + CHUNK);
      const batch = db.batch();
      for (const record of chunk) {
        batch.set(db.collection(COLLECTION).doc(record.id), record);
      }
      await batch.commit();
    }
  }

  return {
    images: await listGalleryImages(),
    imported,
    mirrored,
    failed,
  };
}

/**
 * Download any gallery images still pointing at remote hosts (e.g. WordPress)
 * into Firebase Storage. Processes a limited batch per call to avoid timeouts.
 */
export async function mirrorRemoteGalleryImagesToStorage(options?: {
  limit?: number;
}): Promise<{
  images: GalleryImage[];
  mirrored: number;
  failed: number;
  remaining: number;
}> {
  const limit = Math.max(1, Math.min(options?.limit ?? 12, 40));
  const all = await listGalleryImages();
  const pending = all.filter(needsRemoteMirror);
  const batch = pending.slice(0, limit);

  let mirrored = 0;
  let failed = 0;

  for (const image of batch) {
    try {
      const updated = await mirrorImageFields(image);
      if (updated) mirrored += 1;
    } catch (error) {
      failed += 1;
      console.error("[gallery] mirror failed", image.id, error);
    }
  }

  const remaining = (await listGalleryImages()).filter(needsRemoteMirror).length;

  return {
    images: await listGalleryImages(),
    mirrored,
    failed,
    remaining,
  };
}

/** Seed local files if empty, then import any missing WordPress gallery photos. */
export async function ensureGallerySeeded(): Promise<GalleryImage[]> {
  await seedLocalGalleryIfEmpty();
  await syncLocalGalleryMetadata();
  try {
    // Metadata-only sync keeps admin listing fast; use "Pobierz do Storage" to copy files.
    const { images } = await importWordpressGalleryImages({ download: false });
    return images;
  } catch (error) {
    console.error("[gallery] WordPress import skipped", error);
    return listGalleryImages();
  }
}

export async function listFeaturedHomeImages(): Promise<GalleryImage[]> {
  const images = await listGalleryImages();
  // Only explicitly starred images — order by featuredSortOrder (not gallery sort).
  return images
    .filter((image) => image.featuredOnHome)
    .sort(
      (a, b) =>
        (a.featuredSortOrder ?? a.sortOrder) -
          (b.featuredSortOrder ?? b.sortOrder) ||
        a.createdAt.localeCompare(b.createdAt),
    )
    .slice(0, MAX_FEATURED_HOME);
}

async function nextFeaturedSortOrder(excludeId?: string) {
  const featured = await listFeaturedHomeImages();
  const others = featured.filter((image) => image.id !== excludeId);
  if (others.length === 0) return 0;
  return Math.max(...others.map((image) => image.featuredSortOrder ?? 0)) + 1;
}

async function publicUpload(
  file: File,
  folder: string,
): Promise<{ url: string; path: string }> {
  return uploadBufferToGallery({
    buffer: Buffer.from(await file.arrayBuffer()),
    contentType: file.type || "image/jpeg",
    folder,
    filename: file.name || "image.jpg",
  });
}

async function deleteStoragePaths(paths: string[]) {
  if (!paths.length) return;
  const bucket = getAdminBucket();
  await Promise.all(
    paths.map(async (path) => {
      try {
        await bucket.file(path).delete({ ignoreNotFound: true });
      } catch (error) {
        console.error("[gallery] storage delete failed", path, error);
      }
    }),
  );
}

export async function createGalleryImage(input: {
  alt: string;
  sortOrder?: number;
  category?: GalleryCategory | string | null;
  featuredOnHome?: boolean;
  file: File;
  beforeFile?: File | null;
  afterFile?: File | null;
}) {
  if (!input.alt.trim()) throw new Error("Alt text is required");
  const alt = normalizeImageAlt(input.alt);
  if (!input.file) throw new Error("Image is required");

  const featuredOnHome = Boolean(input.featuredOnHome);
  await assertFeaturedSlotAvailable(featuredOnHome);
  const category = asCategory(input.category ?? null);

  const id = randomUUID();
  const storagePaths: string[] = [];

  const main = await publicUpload(input.file, id);
  storagePaths.push(main.path);

  let beforeSrc: string | null = null;
  let afterSrc: string | null = null;

  if (input.beforeFile) {
    const before = await publicUpload(input.beforeFile, id);
    storagePaths.push(before.path);
    beforeSrc = before.url;
  }
  if (input.afterFile) {
    const after = await publicUpload(input.afterFile, id);
    storagePaths.push(after.path);
    afterSrc = after.url;
  } else if (beforeSrc) {
    afterSrc = main.url;
  }

  const existing = await listGalleryImages();
  const sortOrder =
    typeof input.sortOrder === "number"
      ? input.sortOrder
      : existing.length > 0
        ? Math.max(...existing.map((i) => i.sortOrder)) + 1
        : 0;
  const featuredSortOrder = featuredOnHome
    ? await nextFeaturedSortOrder()
    : null;

  const now = nowIso();
  const record: GalleryImage = {
    id,
    src: main.url,
    fullSrc: main.url,
    beforeSrc,
    afterSrc,
    alt,
    sortOrder,
    category,
    featuredOnHome,
    featuredSortOrder,
    storagePaths,
    createdAt: now,
    updatedAt: now,
  };

  const db = getAdminDb();
  await db.collection(COLLECTION).doc(id).set(record);
  return record;
}

export async function updateGalleryImage(
  id: string,
  input: GalleryImageInput & {
    file?: File | null;
    beforeFile?: File | null;
    afterFile?: File | null;
    clearBefore?: boolean;
    clearAfter?: boolean;
  },
) {
  const existing = await getGalleryImageById(id);
  if (!existing) throw new Error("Image not found");

  const storagePaths = [...existing.storagePaths];
  let src = existing.src;
  let fullSrc = existing.fullSrc;
  let beforeSrc = existing.beforeSrc;
  let afterSrc = existing.afterSrc;

  if (input.file) {
    const uploaded = await publicUpload(input.file, id);
    storagePaths.push(uploaded.path);
    src = uploaded.url;
    fullSrc = uploaded.url;
  }

  if (input.clearBefore) {
    beforeSrc = null;
  } else if (input.beforeFile) {
    const uploaded = await publicUpload(input.beforeFile, id);
    storagePaths.push(uploaded.path);
    beforeSrc = uploaded.url;
  }

  if (input.clearAfter) {
    afterSrc = null;
  } else if (input.afterFile) {
    const uploaded = await publicUpload(input.afterFile, id);
    storagePaths.push(uploaded.path);
    afterSrc = uploaded.url;
  }

  if (beforeSrc && !afterSrc) {
    afterSrc = src;
  }

  const featuredOnHome =
    input.featuredOnHome !== undefined
      ? Boolean(input.featuredOnHome)
      : existing.featuredOnHome;
  if (featuredOnHome && !existing.featuredOnHome) {
    await assertFeaturedSlotAvailable(true, id);
  }

  let featuredSortOrder = existing.featuredSortOrder;
  if (!featuredOnHome) {
    featuredSortOrder = null;
  } else if (input.featuredSortOrder !== undefined) {
    featuredSortOrder = input.featuredSortOrder;
  } else if (!existing.featuredOnHome) {
    featuredSortOrder = await nextFeaturedSortOrder(id);
  } else if (featuredSortOrder == null) {
    featuredSortOrder = await nextFeaturedSortOrder(id);
  }

  const now = nowIso();
  const updated: GalleryImage = {
    ...existing,
    src: input.src?.trim() || src,
    fullSrc:
      input.fullSrc !== undefined
        ? input.fullSrc?.trim() || null
        : fullSrc,
    beforeSrc:
      input.beforeSrc !== undefined
        ? input.beforeSrc?.trim() || null
        : beforeSrc,
    afterSrc:
      input.afterSrc !== undefined
        ? input.afterSrc?.trim() || null
        : afterSrc,
    alt: normalizeImageAlt(input.alt?.trim() || existing.alt),
    sortOrder:
      typeof input.sortOrder === "number" ? input.sortOrder : existing.sortOrder,
    category:
      input.category !== undefined
        ? asCategory(input.category)
        : existing.category,
    featuredOnHome,
    featuredSortOrder,
    storagePaths,
    updatedAt: now,
  };

  if (!updated.alt) throw new Error("Alt text is required");

  const db = getAdminDb();
  await db.collection(COLLECTION).doc(id).set(updated);
  return updated;
}

export async function setGalleryImageFeatured(id: string, featuredOnHome: boolean) {
  return updateGalleryImage(id, { featuredOnHome });
}

/** Persist gallery list order from an ordered id list (admin drag-and-drop). */
export async function reorderGalleryImages(orderedIds: string[]) {
  const unique = [...new Set(orderedIds.map((id) => id.trim()).filter(Boolean))];
  if (unique.length === 0) throw new Error("Nothing to reorder.");

  const existing = await listGalleryImages();
  const byId = new Map(existing.map((image) => [image.id, image]));
  for (const id of unique) {
    if (!byId.has(id)) throw new Error(`Image not found: ${id}`);
  }

  const remaining = existing
    .filter((image) => !unique.includes(image.id))
    .map((image) => image.id);
  const finalOrder = [...unique, ...remaining];

  const db = getAdminDb();
  const batch = db.batch();
  const now = nowIso();
  finalOrder.forEach((id, index) => {
    batch.update(db.collection(COLLECTION).doc(id), {
      sortOrder: index,
      updatedAt: now,
    });
  });
  await batch.commit();

  return listGalleryImages();
}

/** Persist homepage featured order from an ordered id list. */
export async function reorderFeaturedHomeImages(orderedIds: string[]) {
  const unique = [...new Set(orderedIds.map((id) => id.trim()).filter(Boolean))];
  if (unique.length === 0) throw new Error("Nothing to reorder.");

  const featured = await listFeaturedHomeImages();
  const featuredIds = new Set(featured.map((image) => image.id));
  for (const id of unique) {
    if (!featuredIds.has(id)) {
      throw new Error("Only homepage images can be reordered here.");
    }
  }

  const db = getAdminDb();
  const batch = db.batch();
  const now = nowIso();
  unique.forEach((id, index) => {
    batch.update(db.collection(COLLECTION).doc(id), {
      featuredSortOrder: index,
      updatedAt: now,
    });
  });
  await batch.commit();

  return listFeaturedHomeImages();
}

/** Swap / move a featured image left (-1) or right (+1) in the homepage strip. */
export async function moveFeaturedHomeImage(id: string, direction: -1 | 1) {
  const featured = await listFeaturedHomeImages();
  const index = featured.findIndex((image) => image.id === id);
  if (index < 0) throw new Error("Image is not on the homepage.");
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= featured.length) {
    return featured[index]!;
  }

  const current = featured[index]!;
  const neighbor = featured[targetIndex]!;
  const currentOrder = current.featuredSortOrder ?? index;
  const neighborOrder = neighbor.featuredSortOrder ?? targetIndex;

  const db = getAdminDb();
  const now = nowIso();
  await Promise.all([
    db.collection(COLLECTION).doc(current.id).update({
      featuredSortOrder: neighborOrder,
      updatedAt: now,
    }),
    db.collection(COLLECTION).doc(neighbor.id).update({
      featuredSortOrder: currentOrder,
      updatedAt: now,
    }),
  ]);

  return {
    ...current,
    featuredSortOrder: neighborOrder,
    updatedAt: now,
  };
}

export async function deleteGalleryImage(id: string) {
  const existing = await getGalleryImageById(id);
  if (!existing) throw new Error("Image not found");

  const db = getAdminDb();
  await db.collection(COLLECTION).doc(id).delete();
  await deleteStoragePaths(existing.storagePaths);
}
