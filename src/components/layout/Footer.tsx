import { getLocale, getTranslations } from "next-intl/server";
import { MapPin, Mail, Phone } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getLocalizedAddress, serviceRoutes, siteConfig } from "@/content/site";
import { ConsentMap } from "@/components/shared/ConsentMap";
import { CookieSettingsButton } from "@/components/shared/CookieSettingsButton";
import { TrackedExternalLink } from "@/components/shared/TrackedExternalLink";
import { InstagramIcon } from "@/components/ui/InstagramIcon";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";

export async function Footer() {
  const t = await getTranslations("footer");
  const tNav = await getTranslations("nav");
  const tServices = await getTranslations("services");
  const tCta = await getTranslations("cta");
  const locale = await getLocale();
  const address = getLocalizedAddress(locale);
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-white/5 bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-2 md:px-6 lg:grid-cols-4">
        <div>
          <p className="font-logo text-2xl text-white">
            Hekomi<span className="text-accent">moto</span>
          </p>
          <p className="mt-3 text-sm text-muted">{t("tagline")}</p>
          <div className="mt-5">
            <LanguageSwitcher />
          </div>
          <div className="mt-6 flex gap-3">
            <a
              href={siteConfig.social.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-muted hover:text-accent"
              aria-label="Instagram"
            >
              <InstagramIcon className="h-5 w-5" />
            </a>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
            {t("services")}
          </h3>
          <ul className="mt-4 space-y-2">
            {serviceRoutes.map((s) => (
              <li key={s.href}>
                <Link
                  href={s.href}
                  className="text-sm text-muted transition-colors hover:text-accent"
                >
                  {tServices(`${s.key}.title`)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
            {t("contact")}
          </h3>
          <ul className="mt-4 space-y-3 text-sm text-muted">
            <li>
              <TrackedExternalLink
                contactMethod="phone"
                href={siteConfig.phoneHref}
                className="inline-flex items-center gap-2 hover:text-accent"
              >
                <Phone className="h-4 w-4 text-accent" />
                {siteConfig.phone}
              </TrackedExternalLink>
            </li>
            <li>
              <TrackedExternalLink
                contactMethod="email"
                href={siteConfig.emailHref}
                className="inline-flex items-center gap-2 hover:text-accent"
              >
                <Mail className="h-4 w-4 text-accent" />
                {siteConfig.email}
              </TrackedExternalLink>
            </li>
            <li className="inline-flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <span>
                {siteConfig.name}
                <br />
                {siteConfig.ownerName}
                <br />
                {address.line1}
                <br />
                {address.line2}
                <br />
                NIP {siteConfig.nip}
                <br />
                REGON {siteConfig.regon}
                <br />
                <a
                  href={siteConfig.ceidgUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent hover:underline"
                >
                  {t("ceidg")}
                </a>
              </span>
            </li>
          </ul>
          <div className="mt-5">
            <h4 className="text-sm font-semibold text-white">{t("hours")}</h4>
            <ul className="mt-2 space-y-1 text-sm text-muted">
              <li>
                {t("weekdays")}: {siteConfig.hours.weekdays}
              </li>
              <li>
                {t("saturday")}: {t("closed")}
              </li>
              <li>
                {t("sunday")}: {t("closed")}
              </li>
            </ul>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
            {t("map")}
          </h3>
          <div className="mt-4">
            <ConsentMap title={t("map")} />
          </div>
          <a
            href={siteConfig.mapsLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-block text-sm text-accent hover:underline"
          >
            {tCta("getDirections")}
          </a>
          <div className="mt-6">
            <h4 className="text-sm font-semibold text-white">{t("company")}</h4>
            <ul className="mt-2 space-y-2">
              <li>
                <Link href="/about" className="text-sm text-muted hover:text-accent">
                  {tNav("about")}
                </Link>
              </li>
              <li>
                <Link href="/faq" className="text-sm text-muted hover:text-accent">
                  {tNav("faq")}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-sm text-muted hover:text-accent">
                  {tNav("contact")}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-sm text-muted hover:text-accent">
                  {t("privacy")}
                </Link>
              </li>
              <li>
                <CookieSettingsButton className="text-sm text-muted hover:text-accent" />
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-white/5 px-4 py-6 text-center text-xs text-muted md:px-6">
        <p>
          © {year} {siteConfig.legalName}. {t("rights")}{" "}
          <Link href="/privacy" className="underline-offset-2 hover:text-accent hover:underline">
            {t("privacy")}
          </Link>
          {" · "}
          <CookieSettingsButton className="underline-offset-2 hover:text-accent hover:underline" />
        </p>
        <p className="mt-2">
          {siteConfig.ownerName} · NIP {siteConfig.nip} · REGON{" "}
          {siteConfig.regon} ·{" "}
          <a
            href={siteConfig.ceidgUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-2 hover:text-accent hover:underline"
          >
            {t("ceidg")}
          </a>
        </p>
        <p className="mt-2">
          <a
            href="https://pwlo.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted/70 transition-colors hover:text-accent"
          >
            created by pwlo.dev
          </a>
        </p>
      </div>
    </footer>
  );
}
