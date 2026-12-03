"use client";

import { logEvent } from "firebase/analytics";
import { getCookieConsent } from "@/lib/cookies";
import { getFirebaseAnalytics } from "@/lib/firebase";

export type ContactMethod = "whatsapp" | "phone" | "email";

type EventParams = Record<string, string | number | boolean | undefined>;

function pagePath() {
  if (typeof window === "undefined") return undefined;
  return window.location.pathname;
}

function pushDataLayer(event: string, params: EventParams) {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...params });
  window.gtag?.("event", event, params);
}

async function pushFirebase(event: string, params: EventParams) {
  try {
    const analytics = await getFirebaseAnalytics();
    if (!analytics) return;
    const cleaned: Record<string, string | number> = {};
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined) continue;
      cleaned[key] = typeof value === "boolean" ? Number(value) : value;
    }
    logEvent(analytics, event, cleaned);
  } catch {
    // Analytics must never break UX
  }
}

/** Consent-gated custom event. Never send PII. */
export function trackAnalyticsEvent(event: string, params: EventParams = {}) {
  if (typeof window === "undefined") return;
  if (getCookieConsent() !== "accepted") return;
  pushDataLayer(event, params);
  void pushFirebase(event, params);
}

export function trackContactClick(method: ContactMethod) {
  trackAnalyticsEvent("contact_click", {
    contact_method: method,
    page_path: pagePath(),
  });
}

export function trackGenerateLead(leadSource = "contact_form") {
  trackAnalyticsEvent("generate_lead", {
    lead_source: leadSource,
    page_path: pagePath(),
  });
}
