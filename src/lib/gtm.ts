export const GTM_ID = "GTM-W35T42M";

export type GtmConsentState = "granted" | "denied";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/** Push Consent Mode update after the cookie banner choice. */
export function updateGtmConsent(granted: boolean) {
  if (typeof window === "undefined") return;
  const value: GtmConsentState = granted ? "granted" : "denied";
  window.gtag?.("consent", "update", {
    ad_storage: value,
    ad_user_data: value,
    ad_personalization: value,
    analytics_storage: value,
  });
}
