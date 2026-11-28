import { getTranslations } from "next-intl/server";
import { Check } from "lucide-react";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { CTASection } from "@/components/shared/CTASection";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { ServiceHeroImagePair } from "@/components/shared/ServiceHeroImagePair";
import Image from "next/image";
import {
  hailHeroPair,
  mobileHeroImage,
  parkingHeroPair,
  vandalismHeroPair,
} from "@/content/gallery";
import type { ServiceKey } from "@/types";

const benefitKeys = ["paint", "fast", "cost"] as const;

type ServicePageProps = {
  serviceKey: ServiceKey;
};

export async function ServicePageContent({ serviceKey }: ServicePageProps) {
  const t = await getTranslations("services");
  const tWhy = await getTranslations("whyUs");
  const tProcess = await getTranslations("process");
  const tPages = await getTranslations("servicePages");
  const tBeforeAfter = await getTranslations("beforeAfter");
  const isMobile = serviceKey === "mobile";
  const heroPair =
    serviceKey === "vandalism"
      ? vandalismHeroPair
      : serviceKey === "parking"
        ? parkingHeroPair
        : serviceKey === "hail"
          ? hailHeroPair
          : null;

  return (
    <>
      <section className="relative overflow-hidden border-b border-white/5 bg-surface py-16 md:py-24">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(227,38,42,0.12),transparent_50%)]" />
        <div className="relative mx-auto max-w-7xl px-4 md:px-6">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-accent">
            Hekomimoto
          </p>
          <h1 className="font-display max-w-3xl text-4xl font-bold tracking-tight text-white md:text-6xl">
            {t(`${serviceKey}.title`)}
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted">
            {t(`${serviceKey}.description`)}
          </p>
          {isMobile ? (
            <p className="mt-4 max-w-2xl text-base text-gold/90">
              {t("mobile.roomNote")}
            </p>
          ) : null}
          {heroPair ? (
            <ServiceHeroImagePair
              images={
                serviceKey === "hail"
                  ? [
                      {
                        src: heroPair.before.src,
                        alt: heroPair.before.alt,
                      },
                      {
                        src: heroPair.after.src,
                        alt: heroPair.after.alt,
                      },
                    ]
                  : [
                      {
                        src: heroPair.before.src,
                        alt: heroPair.before.alt,
                        label: tBeforeAfter("before"),
                      },
                      {
                        src: heroPair.after.src,
                        alt: heroPair.after.alt,
                        label: tBeforeAfter("after"),
                      },
                    ]
              }
            />
          ) : null}
          {isMobile ? (
            <div className="relative mt-8 aspect-[3/4] max-w-md overflow-hidden rounded-2xl border border-white/10 sm:max-w-lg">
              <Image
                src={mobileHeroImage.src}
                alt={mobileHeroImage.alt}
                fill
                priority
                className="object-cover"
                sizes="(max-width: 640px) 90vw, 512px"
              />
            </div>
          ) : null}
        </div>
      </section>

      {!isMobile ? (
        <section className="py-16 md:py-20">
          <div className="mx-auto max-w-7xl px-4 md:px-6">
            <div className="max-w-2xl">
              <SectionHeading
                align="left"
                title={t("benefitsTitle")}
                className="mb-6"
              />
              <ul className="space-y-4">
                {benefitKeys.map((key) => (
                  <li key={key} className="flex gap-3">
                    <Check className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                    <div>
                      <p className="font-medium text-white">
                        {tWhy(`items.${key}.title`)}
                      </p>
                      <p className="text-sm text-muted">
                        {tWhy(`items.${key}.text`)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      {!isMobile ? (
        <section className="bg-grid py-16">
          <div className="mx-auto max-w-7xl px-4 md:px-6">
            <SectionHeading title={t("processTitle")} />
            <div className="grid gap-4 md:grid-cols-4">
              {(["1", "2", "3", "4"] as const).map((step) => (
                <GlassPanel key={step}>
                  <p className="text-accent font-display text-2xl font-bold">
                    {step}
                  </p>
                  <h3 className="mt-2 font-semibold text-white">
                    {tProcess(`steps.${step}.title`)}
                  </h3>
                  <p className="mt-2 text-sm text-muted">
                    {tProcess(`steps.${step}.text`)}
                  </p>
                </GlassPanel>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <CTASection title={tPages("ctaTitle")} subtitle={tPages("ctaSubtitle")} />
    </>
  );
}
