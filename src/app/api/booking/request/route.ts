import { NextResponse } from "next/server";
import {
  emailAdminNewBooking,
  emailCustomerBookingReceived,
} from "@/lib/booking/email";
import { createPendingBooking } from "@/lib/booking/store";
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_FILES,
} from "@/lib/image-upload";
import { MailerConfigError } from "@/lib/mailer";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const name = String(form.get("name") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const message = String(form.get("message") ?? "").trim();
    const locale = String(form.get("locale") ?? "pl").trim();
    const slotId = String(form.get("slotId") ?? "").trim();

    if (!name || !phone || !email || !slotId) {
      return NextResponse.json(
        { error: "Name, phone, email and slot are required." },
        { status: 400 },
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Invalid email." }, { status: 400 });
    }

    const files = form
      .getAll("files")
      .filter((f): f is File => f instanceof File && f.size > 0);

    if (files.length < 1) {
      return NextResponse.json(
        { error: "At least one damage photo is required." },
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

    const { booking, files: uploaded } = await createPendingBooking({
      slotId,
      name,
      phone,
      email,
      message,
      locale,
      files,
    });

    try {
      await emailAdminNewBooking(booking, uploaded);
      await emailCustomerBookingReceived(booking);
    } catch (mailError) {
      if (mailError instanceof MailerConfigError) {
        console.warn("[booking] emails skipped:", mailError.message);
      } else {
        console.error("[booking] email notify failed", mailError);
      }
    }

    return NextResponse.json({ ok: true, bookingId: booking.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    console.error("[booking] request failed", error);
    const status =
      message === "Slot unavailable" || message === "Slot is in the past"
        ? 409
        : message === "Slot not found"
          ? 404
          : message.includes("required") || message.includes("photo")
            ? 400
            : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
