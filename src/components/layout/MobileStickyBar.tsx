"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, MessageCircle, Menu, Phone, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { navItems, serviceRoutes, siteConfig } from "@/content/site";
import { TrackedExternalLink } from "@/components/shared/TrackedExternalLink";
import { useQuoteWidget } from "@/components/providers/QuoteWidgetProvider";
import { cn } from "@/lib/utils";

export function MobileStickyBar() {
  const t = useTranslations("mobileBar");
  const tNav = useTranslations("nav");
  const tServices = useTranslations("services");
  const { open } = useQuoteWidget();
  const [menuOpen, setMenuOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const servicesId = useId();

  const closeMenu = () => {
    setMenuOpen(false);
    setServicesOpen(false);
  };

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/70 backdrop-blur-sm md:hidden",
          menuOpen ? "block" : "hidden",
        )}
        onClick={closeMenu}
        aria-hidden
      />

      <div
        className={cn(
          "fixed inset-x-0 bottom-16 z-50 mx-4 max-h-[min(70dvh,28rem)] overflow-y-auto rounded-2xl border border-white/10 bg-surface p-4 shadow-2xl md:hidden",
          menuOpen ? "block" : "hidden",
        )}
        role="dialog"
        aria-label={t("menu")}
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="font-logo text-lg">
            Hekomi<span className="text-accent">moto</span>
          </p>
          <button
            type="button"
            onClick={closeMenu}
            aria-label={tNav("closeMenu")}
            className="rounded-lg p-2 hover:bg-white/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex flex-col gap-1">
          {navItems.map((item) =>
            item.key === "services" ? (
              <div key={item.key}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm text-white hover:bg-white/5"
                  aria-expanded={servicesOpen}
                  aria-controls={servicesId}
                  onClick={() => setServicesOpen((v) => !v)}
                >
                  {tNav("services")}
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 text-muted transition-transform duration-150",
                      servicesOpen && "rotate-180",
                    )}
                    aria-hidden
                  />
                </button>
                <div
                  id={servicesId}
                  hidden={!servicesOpen}
                  className="ml-2 border-l border-white/10 pl-2"
                >
                  {serviceRoutes.map((s) => (
                    <Link
                      key={s.href}
                      href={s.href}
                      className="block rounded-lg px-3 py-2.5 text-sm text-muted hover:bg-white/5 hover:text-white"
                      onClick={closeMenu}
                    >
                      {tServices(`${s.key}.title`)}
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <Link
                key={item.key}
                href={item.href}
                className="rounded-lg px-3 py-3 text-sm text-white hover:bg-white/5"
                onClick={closeMenu}
              >
                {tNav(item.key)}
              </Link>
            ),
          )}
          <button
            type="button"
            className="mt-2 rounded-lg bg-accent px-3 py-3 text-sm font-semibold text-white"
            onClick={() => {
              closeMenu();
              open();
            }}
          >
            {tNav("freeQuote")}
          </button>
        </nav>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-background/95 backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-3 gap-1 px-2 py-2">
          <TrackedExternalLink
            contactMethod="phone"
            href={siteConfig.phoneHref}
            className="flex flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium text-white hover:bg-white/5"
          >
            <Phone className="h-5 w-5 text-accent" />
            {t("call")}
          </TrackedExternalLink>
          <TrackedExternalLink
            contactMethod="whatsapp"
            href={siteConfig.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium text-white hover:bg-white/5"
          >
            <MessageCircle className="h-5 w-5 text-accent" />
            {t("whatsapp")}
          </TrackedExternalLink>
          <button
            type="button"
            onClick={() =>
              setMenuOpen((v) => {
                if (v) setServicesOpen(false);
                return !v;
              })
            }
            className="flex flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium text-white hover:bg-white/5"
          >
            <Menu className="h-5 w-5 text-accent" />
            {t("menu")}
          </button>
        </div>
      </div>
    </>
  );
}
