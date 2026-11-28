import { NextResponse } from "next/server";
import {
  fetchWordpressUrl,
  shouldUseWordpressLegacyIp,
} from "@/lib/wordpress-origin";

export const runtime = "nodejs";

/**
 * Proxy WordPress media that still lives on the legacy host after
 * hekomimoto.com DNS was pointed at Vercel/App Hosting.
 */
export async function GET(request: Request) {
  const src = new URL(request.url).searchParams.get("src")?.trim() ?? "";
  if (!src || !shouldUseWordpressLegacyIp(src)) {
    return NextResponse.json({ error: "Invalid media URL." }, { status: 400 });
  }

  try {
    const pathname = new URL(src).pathname;
    if (!pathname.startsWith("/wp-content/uploads/")) {
      return NextResponse.json({ error: "Invalid media path." }, { status: 400 });
    }

    const res = await fetchWordpressUrl(src, {
      headers: { Accept: "image/*,*/*" },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `Upstream ${res.status}` },
        { status: 502 },
      );
    }

    const contentType = res.headers.get("content-type") || "image/jpeg";
    const body = await res.arrayBuffer();
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch (error) {
    console.error("[wp-media] proxy failed", error);
    return NextResponse.json({ error: "Failed to load media." }, { status: 502 });
  }
}
