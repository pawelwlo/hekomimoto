export const COOKIE_CONSENT_KEY = "hekomimoto-cookie-consent";
export const COOKIE_SETTINGS_EVENT = "cookie-settings-open";

export type CookieConsent = "accepted" | "declined";

export function getCookieConsent(): CookieConsent | null {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(COOKIE_CONSENT_KEY);
  if (value === "accepted" || value === "declined") return value;
  return null;
}

export function setCookieConsent(value: CookieConsent) {
  window.localStorage.setItem(COOKIE_CONSENT_KEY, value);
  window.dispatchEvent(
    new CustomEvent("cookie-consent-changed", { detail: value }),
  );
}

/** Re-open the cookie banner so the visitor can change or withdraw consent. */
export function openCookieSettings() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(COOKIE_SETTINGS_EVENT));
}
