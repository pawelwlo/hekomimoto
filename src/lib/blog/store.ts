import { randomUUID } from "crypto";
import { getAdminDb } from "@/lib/firebase-admin";
import {
  decodeHtmlEntities,
  sanitizeBlogHtml,
  slugify,
  stripHtml,
  stripLegacyWorkshopAddress,
} from "@/lib/blog/sanitize";
import type { BlogPost, BlogPostInput, BlogPostStatus } from "@/lib/blog/types";
import {
  deleteStoragePaths,
  mediaUrlRewriteVariants,
  mirrorRemoteImageToStorage,
  normalizeRemoteMediaUrl,
  uploadFileToStorage,
} from "@/lib/storage-mirror";

export async function uploadBlogImage(file: File) {
  return uploadFileToStorage(file, "blog/uploads");
}

const POSTS = "blogPosts";

function nowIso() {
  return new Date().toISOString();
}

function asPost(id: string, data: Record<string, unknown>): BlogPost {
  return {
    id,
    slug: String(data.slug ?? ""),
    title: decodeHtmlEntities(String(data.title ?? "")),
    excerpt: stripLegacyWorkshopAddress(
      decodeHtmlEntities(String(data.excerpt ?? "")),
    ),
    contentHtml: stripLegacyWorkshopAddress(String(data.contentHtml ?? "")),
    coverImageUrl: data.coverImageUrl ? String(data.coverImageUrl) : null,
    status: (data.status as BlogPostStatus) === "draft" ? "draft" : "published",
    publishedAt: data.publishedAt ? String(data.publishedAt) : null,
    createdAt: String(data.createdAt ?? nowIso()),
    updatedAt: String(data.updatedAt ?? nowIso()),
    wpId: typeof data.wpId === "number" ? data.wpId : null,
    storagePaths: Array.isArray(data.storagePaths)
      ? data.storagePaths.map(String)
      : [],
  };
}

function collectRemoteMediaUrls(post: BlogPost): string[] {
  const found = new Set<string>();
  const add = (raw: string | null | undefined) => {
    if (!raw) return;
    const normalized = normalizeRemoteMediaUrl(raw);
    if (normalized) found.add(normalized);
  };

  add(post.coverImageUrl);

  for (const match of post.contentHtml.matchAll(
    /(?:src|href)=["']([^"']+)["']/gi,
  )) {
    add(match[1]);
  }

  for (const match of post.contentHtml.matchAll(/srcset=["']([^"']+)["']/gi)) {
    const value = match[1] ?? "";
    for (const part of value.split(",")) {
      const url = part.trim().split(/\s+/)[0];
      add(url);
    }
  }

  return [...found];
}

export function blogPostNeedsRemoteMirror(post: BlogPost) {
  return collectRemoteMediaUrls(post).length > 0;
}

function rewriteMediaUrls(
  html: string,
  replacements: Map<string, string>,
): string {
  let out = html;
  for (const [remote, local] of replacements) {
    for (const variant of mediaUrlRewriteVariants(remote)) {
      if (!variant || variant === local) continue;
      out = out.split(variant).join(local);
    }
  }
  return out;
}

async function mirrorBlogPostImages(
  post: BlogPost,
  maxDownloads: number,
): Promise<{ post: BlogPost; downloaded: number } | null> {
  const remotes = collectRemoteMediaUrls(post);
  if (!remotes.length || maxDownloads <= 0) return null;

  const batch = remotes.slice(0, maxDownloads);
  const replacements = new Map<string, string>();
  const storagePaths = [...post.storagePaths];

  for (const remote of batch) {
    const uploaded = await mirrorRemoteImageToStorage(
      remote,
      `blog/${post.id}`,
    );
    storagePaths.push(uploaded.path);
    replacements.set(remote, uploaded.url);
  }

  let coverImageUrl = post.coverImageUrl;
  if (coverImageUrl) {
    const normalized = normalizeRemoteMediaUrl(coverImageUrl);
    if (normalized && replacements.has(normalized)) {
      coverImageUrl = replacements.get(normalized)!;
    }
  }

  const contentHtml = rewriteMediaUrls(post.contentHtml, replacements);
  const updated: BlogPost = {
    ...post,
    coverImageUrl,
    contentHtml,
    storagePaths,
    updatedAt: nowIso(),
  };

  const db = getAdminDb();
  await db.collection(POSTS).doc(post.id).set(updated);
  return { post: updated, downloaded: batch.length };
}

/**
 * Copy WordPress (and other remote) images from blog posts into Firebase
 * Storage, rewriting cover + HTML URLs. Batched by download count.
 */
export async function mirrorRemoteBlogImagesToStorage(options?: {
  limit?: number;
}): Promise<{
  posts: BlogPost[];
  mirroredPosts: number;
  mirroredFiles: number;
  failed: number;
  remaining: number;
}> {
  const limit = Math.max(1, Math.min(options?.limit ?? 12, 40));
  const all = await listBlogPosts({ status: "all" });
  const pending = all.filter(blogPostNeedsRemoteMirror);

  let mirroredPosts = 0;
  let mirroredFiles = 0;
  let failed = 0;
  let downloadsLeft = limit;

  for (const post of pending) {
    if (downloadsLeft <= 0) break;
    try {
      const result = await mirrorBlogPostImages(post, downloadsLeft);
      if (!result) continue;
      mirroredPosts += 1;
      mirroredFiles += result.downloaded;
      downloadsLeft -= result.downloaded;
    } catch (error) {
      failed += 1;
      console.error("[blog] mirror failed", post.id, error);
    }
  }

  const posts = await listBlogPosts({ status: "all" });
  const remaining = posts.filter(blogPostNeedsRemoteMirror).length;

  return {
    posts,
    mirroredPosts,
    mirroredFiles,
    failed,
    remaining,
  };
}

async function assertUniqueSlug(slug: string, excludeId?: string) {
  const db = getAdminDb();
  const snap = await db.collection(POSTS).where("slug", "==", slug).limit(5).get();
  const conflict = snap.docs.find((doc) => doc.id !== excludeId);
  if (conflict) throw new Error("Slug already exists");
}

export async function listBlogPosts(options?: {
  status?: BlogPostStatus | "all";
}) {
  const db = getAdminDb();
  const status = options?.status ?? "published";
  const snap =
    status === "all"
      ? await db.collection(POSTS).get()
      : await db.collection(POSTS).where("status", "==", status).get();
  return snap.docs
    .map((doc) => asPost(doc.id, doc.data() as Record<string, unknown>))
    .sort((a, b) => {
      const aTime = a.publishedAt || a.createdAt;
      const bTime = b.publishedAt || b.createdAt;
      return bTime.localeCompare(aTime);
    });
}

export async function getBlogPostBySlug(slug: string) {
  const db = getAdminDb();
  const snap = await db.collection(POSTS).where("slug", "==", slug).limit(1).get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return asPost(doc.id, doc.data() as Record<string, unknown>);
}

export async function getBlogPostById(id: string) {
  const db = getAdminDb();
  const snap = await db.collection(POSTS).doc(id).get();
  if (!snap.exists) return null;
  return asPost(snap.id, snap.data() as Record<string, unknown>);
}

export async function getBlogPostByWpId(wpId: number) {
  const db = getAdminDb();
  const snap = await db.collection(POSTS).where("wpId", "==", wpId).limit(1).get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return asPost(doc.id, doc.data() as Record<string, unknown>);
}

export async function createBlogPost(input: BlogPostInput & { wpId?: number | null }) {
  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  const slug = slugify(input.slug?.trim() || title);
  if (!slug) throw new Error("Invalid slug");
  await assertUniqueSlug(slug);

  const now = nowIso();
  const status: BlogPostStatus = input.status === "draft" ? "draft" : "published";
  const contentHtml = sanitizeBlogHtml(input.contentHtml ?? "");
  const excerpt =
    input.excerpt?.trim() ||
    stripHtml(contentHtml).slice(0, 220) ||
    "";

  const post: BlogPost = {
    id: randomUUID(),
    slug,
    title,
    excerpt,
    contentHtml,
    coverImageUrl: input.coverImageUrl?.trim() || null,
    status,
    publishedAt:
      status === "published"
        ? input.publishedAt || now
        : input.publishedAt ?? null,
    createdAt: now,
    updatedAt: now,
    wpId: input.wpId ?? null,
    storagePaths: [...(input.appendStoragePaths ?? [])],
  };

  const db = getAdminDb();
  await db.collection(POSTS).doc(post.id).set(post);
  return post;
}

export async function updateBlogPost(id: string, input: BlogPostInput) {
  const existing = await getBlogPostById(id);
  if (!existing) throw new Error("Post not found");

  const title = input.title?.trim() || existing.title;
  const slug = slugify(input.slug?.trim() || existing.slug || title);
  if (!slug) throw new Error("Invalid slug");
  if (slug !== existing.slug) await assertUniqueSlug(slug, id);

  const status: BlogPostStatus =
    input.status === "draft"
      ? "draft"
      : input.status === "published"
        ? "published"
        : existing.status;

  const contentHtml =
    input.contentHtml !== undefined
      ? sanitizeBlogHtml(input.contentHtml)
      : existing.contentHtml;
  const excerpt =
    input.excerpt !== undefined
      ? input.excerpt.trim()
      : existing.excerpt || stripHtml(contentHtml).slice(0, 220);

  const now = nowIso();
  const publishedAt =
    status === "published"
      ? input.publishedAt || existing.publishedAt || now
      : existing.publishedAt;

  const storagePaths = [
    ...existing.storagePaths,
    ...(input.appendStoragePaths ?? []).filter(
      (path) => !existing.storagePaths.includes(path),
    ),
  ];

  const updated: BlogPost = {
    ...existing,
    title,
    slug,
    excerpt,
    contentHtml,
    coverImageUrl:
      input.coverImageUrl !== undefined
        ? input.coverImageUrl?.trim() || null
        : existing.coverImageUrl,
    status,
    publishedAt,
    updatedAt: now,
    storagePaths,
  };

  const db = getAdminDb();
  await db.collection(POSTS).doc(id).set(updated);
  return updated;
}

export async function deleteBlogPost(id: string) {
  const db = getAdminDb();
  const ref = db.collection(POSTS).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Post not found");
  const post = asPost(snap.id, snap.data() as Record<string, unknown>);
  await deleteStoragePaths(post.storagePaths);
  await ref.delete();
}

export async function upsertImportedPost(input: {
  wpId: number;
  slug: string;
  title: string;
  excerpt: string;
  contentHtml: string;
  coverImageUrl: string | null;
  publishedAt: string;
}) {
  const existing = await getBlogPostByWpId(input.wpId);
  if (existing) {
    return updateBlogPost(existing.id, {
      title: input.title,
      slug: input.slug,
      excerpt: input.excerpt,
      contentHtml: input.contentHtml,
      coverImageUrl: input.coverImageUrl,
      status: "published",
      publishedAt: input.publishedAt,
    });
  }

  // Prefer WP slug; if taken, append wp id.
  let slug = slugify(input.slug);
  try {
    await assertUniqueSlug(slug);
  } catch {
    slug = slugify(`${input.slug}-${input.wpId}`);
  }

  return createBlogPost({
    title: input.title,
    slug,
    excerpt: input.excerpt,
    contentHtml: input.contentHtml,
    coverImageUrl: input.coverImageUrl,
    status: "published",
    publishedAt: input.publishedAt,
    wpId: input.wpId,
  });
}
