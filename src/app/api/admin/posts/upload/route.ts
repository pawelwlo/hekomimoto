import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { uploadBlogImage } from "@/lib/blog/store";
import { FirebaseAdminConfigError } from "@/lib/firebase-admin";

export const runtime = "nodejs";

function asFile(value: FormDataEntryValue | null): File | null {
  if (!value || typeof value === "string") return null;
  if (!(value instanceof File) || value.size <= 0) return null;
  return value;
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const form = await request.formData();
    const file = asFile(form.get("file"));
    if (!file) {
      return NextResponse.json({ error: "Image is required." }, { status: 400 });
    }

    const uploaded = await uploadBlogImage(file);
    return NextResponse.json({ ok: true, ...uploaded });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    const message = error instanceof Error ? error.message : "Failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
