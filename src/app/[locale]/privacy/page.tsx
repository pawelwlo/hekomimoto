import { setRequestLocale, getTranslations } from "next-intl/server";
import { buildPageMetadata } from "@/lib/seo";
import { siteConfig } from "@/content/site";
import type { Locale } from "@/i18n/routing";

const SECTIONS = [
  { key: "controller", paragraphs: ["p1", "p2"] },
  { key: "scope", paragraphs: ["p1", "p2", "p3"] },
  { key: "purposes", paragraphs: ["p1", "p2", "p3", "p4"] },
  { key: "cookies", paragraphs: ["p1", "p2", "p3", "p4"] },
  { key: "recipients", paragraphs: ["p1", "p2"] },
  { key: "retention", paragraphs: ["p1", "p2", "p3"] },
  { key: "rights", paragraphs: ["p1", "p2", "p3"] },
  { key: "security", paragraphs: ["p1"] },
  { key: "changes", paragraphs: ["p1"] },
  { key: "contact", paragraphs: ["p1"] },
] as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.privacy" });
  return buildPageMetadata({
    locale: locale as Locale,
    path: "/privacy",
    meta: { title: t("title"), description: t("description") },
  });
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("privacyPage");

  return (
    <section className="border-b border-white/5 bg-surface py-16 md:py-20">
      <div className="mx-auto max-w-3xl px-4 md:px-6">
        <article>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white md:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-3 text-sm text-muted">{t("updated")}</p>
          <p className="mt-6 text-base leading-relaxed text-muted md:text-lg">
            {t("intro")}
          </p>

          <div className="mt-12 space-y-10">
            {SECTIONS.map(({ key, paragraphs }) => (
              <section key={key} aria-labelledby={`privacy-${key}`}>
                <h2
                  id={`privacy-${key}`}
                  className="font-display text-xl font-semibold text-white md:text-2xl"
                >
                  {t(`sections.${key}.title`)}
                </h2>
                <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted md:text-base">
                  {paragraphs.map((p) => (
                    <p key={p}>{t(`sections.${key}.${p}`)}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <p className="mt-12 text-sm text-muted">
            {siteConfig.email} · {siteConfig.phone}
          </p>
        </article>
      </div>
    </section>
  );
}
