"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { MapPin } from "lucide-react";
import { siteConfig } from "@/content/site";
import { getCookieConsent, type CookieConsent } from "@/lib/cookies";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

type ConsentMapProps = {
  title: string;
  className?: string;
  iframeClassName?: string;
};

/**
 * Google Maps embed loads only after consent (or explicit click-to-load).
 * Without consent, shows a placeholder + link to open Maps externally.
 */
export function ConsentMap({
  title,
  className,
  iframeClassName,
}: ConsentMapProps) {
  const t = useTranslations("mapConsent");
  const [allowed, setAllowed] = useState(false);
  const [clicked, setClicked] = useState(false);

  useEffect(() => {
    function sync(consent: CookieConsent | null = getCookieConsent()) {
      setAllowed(consent === "accepted");
    }
    sync();
    function onConsent(event: Event) {
      sync((event as CustomEvent<CookieConsent>).detail);
    }
    window.addEventListener("cookie-consent-changed", onConsent);
    return () => window.removeEventListener("cookie-consent-changed", onConsent);
  }, []);

  const showMap = allowed || clicked;

  if (showMap) {
    return (
      <div className={cn("overflow-hidden rounded-xl border border-white/10", className)}>
        <iframe
          title={title}
          src={siteConfig.mapsEmbedUrl}
          className={cn(
            "h-40 w-full grayscale invert-[0.9] contrast-125",
            iframeClassName,
          )}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-8 text-center",
        className,
      )}
    >
      <MapPin className="h-8 w-8 text-accent" aria-hidden />
      <p className="max-w-sm text-sm text-muted">{t("hint")}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button type="button" size="sm" onClick={() => setClicked(true)}>
          {t("load")}
        </Button>
        <a
          href={siteConfig.mapsLink}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-medium text-accent hover:underline"
        >
          {t("openExternal")}
        </a>
      </div>
    </div>
  );
}
