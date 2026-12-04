"use client";

import { useEffect } from "react";
import { getCookieConsent, type CookieConsent } from "@/lib/cookies";
import { loadGoogleTagManager, updateGtmConsent } from "@/lib/gtm";

/**
 * Loads Google Tag Manager only after marketing/analytics consent.
 * Decline keeps GTM unloaded so Ads/Analytics tags cannot fire.
 */
export function ConsentGatedTags() {
  useEffect(() => {
    function apply(consent: CookieConsent | null = getCookieConsent()) {
      if (consent === "accepted") {
        updateGtmConsent(true);
        loadGoogleTagManager();
        return;
      }
      updateGtmConsent(false);
    }

    apply();

    function onConsent(event: Event) {
      apply((event as CustomEvent<CookieConsent>).detail);
    }

    window.addEventListener("cookie-consent-changed", onConsent);
    return () => window.removeEventListener("cookie-consent-changed", onConsent);
  }, []);

  return null;
}
