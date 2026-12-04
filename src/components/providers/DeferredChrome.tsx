"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const FloatingQuoteWidget = dynamic(
  () =>
    import("@/components/shared/FloatingQuoteWidget").then(
      (m) => m.FloatingQuoteWidget,
    ),
  { ssr: false },
);

const CookieConsent = dynamic(
  () =>
    import("@/components/shared/CookieConsent").then((m) => m.CookieConsent),
  { ssr: false },
);

const FirebaseAnalytics = dynamic(
  () =>
    import("@/components/providers/FirebaseAnalytics").then(
      (m) => m.FirebaseAnalytics,
    ),
  { ssr: false },
);

/** Non-critical chrome loaded after idle to keep first paint / TBT light. */
export function DeferredChrome() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const enable = () => {
      if (!cancelled) setReady(true);
    };

    let idleId: number | undefined;
    let timerId: number | undefined;

    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(enable, { timeout: 2500 });
    } else {
      timerId = window.setTimeout(enable, 1200);
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, []);

  if (!ready) return null;

  return (
    <>
      <FloatingQuoteWidget />
      <CookieConsent />
      <FirebaseAnalytics />
    </>
  );
}

