"use client";

import { useTranslations } from "next-intl";
import { Phone } from "lucide-react";
import { siteConfig } from "@/content/site";
import { useQuoteWidget } from "@/components/providers/QuoteWidgetProvider";
import { Button } from "@/components/ui/Button";

export function HeroCTAs() {
  const tCta = useTranslations("cta");
  const { open } = useQuoteWidget();

  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row">
      <Button size="lg" onClick={open}>
        {tCta("sendPhotos")}
      </Button>
      <a href={siteConfig.phoneHref}>
        <Button
          size="lg"
          variant="secondary"
          leftIcon={<Phone className="h-4 w-4" />}
          className="w-full sm:w-auto"
        >
          {tCta("callNow")}
        </Button>
      </a>
    </div>
  );
}
