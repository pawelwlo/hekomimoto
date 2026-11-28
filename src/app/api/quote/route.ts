import { NextResponse } from "next/server";
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_FILES,
} from "@/lib/image-upload";
import { MailerConfigError, sendQuoteEmails } from "@/lib/mailer";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const name = String(form.get("name") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const message = String(form.get("message") ?? "").trim();
    const locale = String(form.get("locale") ?? "pl").trim();
    const messageOnly =
      form.get("messageOnly") === "true" || form.get("messageOnly") === "on";

    if (!name || !phone || !email) {
      return NextResponse.json(
        { error: "Name, phone and email are required." },
        { status: 400 },
      );
    }

    const files = form
      .getAll("files")
      .filter((f): f is File => f instanceof File && f.size > 0);

    if (files.length < 1 && !messageOnly) {
      return NextResponse.json(
        { error: "At least one damage photo is required." },
        { status: 400 },
      );
    }

    if (files.length < 1 && messageOnly && !message) {
      return NextResponse.json(
        { error: "A message is required when no photos are attached." },
        { status: 400 },
      );
    }

    if (files.length > MAX_IMAGE_FILES) {
      return NextResponse.json(
        {
          code: "tooMany",
          fileName: files[MAX_IMAGE_FILES]?.name || "file",
          error: `Maximum ${MAX_IMAGE_FILES} images allowed.`,
        },
        { status: 400 },
      );
    }

    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        return NextResponse.json(
          {
            code: "wrongType",
            fileName: file.name || "file",
            error: `"${file.name || "file"}" is not an image.`,
          },
          { status: 400 },
        );
      }
      if (file.size > MAX_IMAGE_BYTES) {
        return NextResponse.json(
          {
            code: "tooLarge",
            fileName: file.name || "file",
            error: `"${file.name || "file"}" is too large (max 5 MB).`,
          },
          { status: 400 },
        );
      }
    }

    await sendQuoteEmails({ name, phone, email, message, locale, files });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof MailerConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error("Quote API error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected error." },
      { status: 502 },
    );
  }
}
