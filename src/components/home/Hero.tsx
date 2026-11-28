import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { heroImage } from "@/content/gallery";
import { HeroCTAs } from "@/components/home/HeroCTAs";

export async function Hero() {
  const t = await getTranslations("hero");

  return (
    <section className="relative min-h-[88vh] overflow-hidden">
      <Image
        src={heroImage}
        alt={t("imageAlt")}
        fill
        priority
        fetchPriority="high"
        decoding="sync"
        quality={60}
        className="object-cover"
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 100vw, 1200px"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-black/40" />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-black/30" />

      <div className="relative mx-auto flex min-h-[88vh] max-w-7xl flex-col justify-end px-4 pb-16 pt-28 md:justify-center md:px-6 md:pb-24">
        <p className="hero-reveal mb-4 text-sm font-medium uppercase tracking-[0.25em] text-accent">
          {t("badge")}
        </p>
        <h1 className="hero-reveal hero-reveal-delay-1 font-montserrat max-w-4xl text-4xl font-bold leading-[1.05] tracking-tight text-white text-balance sm:text-5xl md:text-6xl lg:text-7xl">
          {t.rich("headline", {
            gold: (chunks) => <span className="text-gold">{chunks}</span>,
          })}
        </h1>
        <p className="hero-reveal hero-reveal-delay-2 mt-5 max-w-2xl text-base text-neutral-300 md:text-lg">
          {t.rich("subheadline", {
            gold: (chunks) => <span className="text-gold">{chunks}</span>,
          })}
        </p>
        <div className="hero-reveal hero-reveal-delay-3">
          <HeroCTAs />
        </div>
      </div>
    </section>
  );
}
