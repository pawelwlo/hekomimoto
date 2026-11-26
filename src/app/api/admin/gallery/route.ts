import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { FirebaseAdminConfigError } from "@/lib/firebase-admin";
import {
  createGalleryImage,
  deleteGalleryImage,
  ensureGallerySeeded,
  importWordpressGalleryImages,
  mirrorRemoteGalleryImagesToStorage,
  moveFeaturedHomeImage,
  reorderFeaturedHomeImages,
  reorderGalleryImages,
  setGalleryImageFeatured,
  updateGalleryImage,
} from "@/lib/gallery/store";

export const runtime = "nodejs";

function asFile(value: FormDataEntryValue | null): File | null {
  if (!value || typeof value === "string") return null;
  if (!(value instanceof File) || value.size <= 0) return null;
  return value;
}

function asBool(value: FormDataEntryValue | null): boolean | undefined {
  if (value == null || value === "") return undefined;
  const raw = String(value);
  if (raw === "1" || raw === "true") return true;
  if (raw === "0" || raw === "false") return false;
  return undefined;
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const images = await ensureGallerySeeded();
    return NextResponse.json({ images });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("[admin] list gallery failed", error);
    return NextResponse.json(
      { error: "Failed to load gallery." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.includes("application/json")) {
      const body = (await request.json().catch(() => null)) as {
        action?: string;
        limit?: number;
      } | null;

      if (body?.action === "importWordpress") {
        const result = await importWordpressGalleryImages({ download: false });
        return NextResponse.json({ ok: true, ...result });
      }

      if (body?.action === "mirrorRemote") {
        const result = await mirrorRemoteGalleryImagesToStorage({
          limit: body.limit,
        });
        return NextResponse.json({ ok: true, ...result });
      }

      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }

    const form = await request.formData();
    const file = asFile(form.get("file"));
    if (!file) {
      return NextResponse.json({ error: "Image is required." }, { status: 400 });
    }

    const sortRaw = String(form.get("sortOrder") ?? "").trim();
    const image = await createGalleryImage({
      alt: String(form.get("alt") ?? ""),
      sortOrder: sortRaw ? Number(sortRaw) : undefined,
      category: String(form.get("category") ?? "") || null,
      featuredOnHome: asBool(form.get("featuredOnHome")) ?? false,
      file,
      beforeFile: asFile(form.get("beforeFile")),
      afterFile: asFile(form.get("afterFile")),
    });
    return NextResponse.json({ ok: true, image });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    const message = error instanceof Error ? error.message : "Failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";

    // Quick featured toggle / reorder from the gallery grid
    if (contentType.includes("application/json")) {
      const body = (await request.json().catch(() => null)) as {
        id?: string;
        featuredOnHome?: boolean;
        action?: string;
        direction?: number;
        orderedIds?: string[];
      } | null;
      const id = String(body?.id ?? "").trim();

      if (body?.action === "moveFeatured") {
        if (!id || (body.direction !== -1 && body.direction !== 1)) {
          return NextResponse.json({ error: "Missing fields." }, { status: 400 });
        }
        const image = await moveFeaturedHomeImage(id, body.direction);
        return NextResponse.json({ ok: true, image });
      }

      if (body?.action === "reorder") {
        const orderedIds = Array.isArray(body.orderedIds) ? body.orderedIds : [];
        const images = await reorderGalleryImages(orderedIds);
        return NextResponse.json({ ok: true, images });
      }

      if (body?.action === "reorderFeatured") {
        const orderedIds = Array.isArray(body.orderedIds) ? body.orderedIds : [];
        const images = await reorderFeaturedHomeImages(orderedIds);
        return NextResponse.json({ ok: true, images });
      }

      if (!id || typeof body?.featuredOnHome !== "boolean") {
        return NextResponse.json({ error: "Missing fields." }, { status: 400 });
      }
      const image = await setGalleryImageFeatured(id, body.featuredOnHome);
      return NextResponse.json({ ok: true, image });
    }

    const form = await request.formData();
    const id = String(form.get("id") ?? "").trim();
    if (!id) {
      return NextResponse.json({ error: "Missing id." }, { status: 400 });
    }

    const sortRaw = String(form.get("sortOrder") ?? "").trim();
    const image = await updateGalleryImage(id, {
      alt: String(form.get("alt") ?? ""),
      sortOrder: sortRaw ? Number(sortRaw) : undefined,
      category: String(form.get("category") ?? "") || null,
      featuredOnHome: asBool(form.get("featuredOnHome")),
      file: asFile(form.get("file")),
      beforeFile: asFile(form.get("beforeFile")),
      afterFile: asFile(form.get("afterFile")),
      clearBefore: String(form.get("clearBefore") ?? "") === "1",
      clearAfter: String(form.get("clearAfter") ?? "") === "1",
    });
    return NextResponse.json({ ok: true, image });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    const message = error instanceof Error ? error.message : "Failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json({ error: "Missing id." }, { status: 400 });
  }

  try {
    await deleteGalleryImage(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
