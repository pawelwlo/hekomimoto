import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "next-intl/server";
import { Hero } from "@/components/home/Hero";
import { ServicesSection } from "@/components/home/ServicesSection";
import { WhyUs } from "@/components/home/WhyUs";
import { BeforeAfterSection } from "@/components/home/BeforeAfterSection";
import { ProcessSection } from "@/components/home/ProcessSection";
import { FAQTeaser } from "@/components/home/FAQTeaser";
import { CTASection } from "@/components/shared/CTASection";
import { buildPageMetadata } from "@/lib/seo";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.home" });
  return buildPageMetadata({
    locale: locale as Locale,
    path: "/",
    meta: { title: t("title"), description: t("description") },
  });
}

function FeaturedSkeleton() {
  return (
    <section className="bg-surface/50 py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="mx-auto mb-10 h-10 max-w-md animate-pulse rounded bg-white/5" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[4/5] animate-pulse rounded-xl bg-white/5"
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      <Hero />
      <ServicesSection />
      <WhyUs />
      <Suspense fallback={<FeaturedSkeleton />}>
        <BeforeAfterSection />
      </Suspense>
      <ProcessSection />
      <FAQTeaser />
      <CTASection />
    </>
  );
}
