export const GTM_ID = "GTM-W35T42M";

export type GtmConsentState = "granted" | "denied";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __hekomimotoGtmLoaded?: boolean;
  }
}

/** Ensure gtag/dataLayer exist without loading the GTM container. */
export function ensureGtagStub() {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  }
}

/** Push Consent Mode update after the cookie banner choice. */
export function updateGtmConsent(granted: boolean) {
  if (typeof window === "undefined") return;
  ensureGtagStub();
  const value: GtmConsentState = granted ? "granted" : "denied";
  window.gtag?.("consent", "update", {
    ad_storage: value,
    ad_user_data: value,
    ad_personalization: value,
    analytics_storage: value,
    functionality_storage: value,
    personalization_storage: value,
    security_storage: "granted",
  });
}

/** Load GTM container only after analytics/marketing consent. */
export function loadGoogleTagManager() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__hekomimotoGtmLoaded) return;
  window.__hekomimotoGtmLoaded = true;

  ensureGtagStub();
  window.dataLayer?.push({
    "gtm.start": new Date().getTime(),
    event: "gtm.js",
  });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  script.id = "gtm-script";
  document.head.appendChild(script);
}
