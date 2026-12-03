import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  fetchAnalyticsDashboard,
  Ga4ConfigError,
} from "@/lib/analytics/reports";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const preset = searchParams.get("preset");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  try {
    const dashboard = await fetchAnalyticsDashboard({ preset, from, to });
    return NextResponse.json(
      { ok: true, dashboard },
      {
        headers: {
          "Cache-Control": "private, max-age=60",
        },
      },
    );
  } catch (error) {
    if (error instanceof Ga4ConfigError) {
      return NextResponse.json(
        { error: error.message, code: "ga4_config" },
        { status: 503 },
      );
    }
    const message = error instanceof Error ? error.message : "Failed";
    if (message.includes("Invalid custom date range")) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    console.error("[admin] analytics failed", error);
    return NextResponse.json(
      { error: "Nie udało się pobrać danych z Google Analytics." },
      { status: 500 },
    );
  }
}
