"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";

export type HeroThumb = {
  src: string;
  alt: string;
  /** Optional caption (e.g. Przed / Po). Omitted when not a before/after pair. */
  label?: string;
};

type ServiceHeroImagePairProps = {
  images: [HeroThumb, HeroThumb];
};

export function ServiceHeroImagePair({ images }: ServiceHeroImagePairProps) {
  const t = useTranslations("galleryPage");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [active, setActive] = useState<HeroThumb | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (active) {
      if (!dialog.open) dialog.showModal();
      closeRef.current?.focus();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [active]);

  return (
    <>
      <div className="mt-8 grid max-w-md grid-cols-2 gap-3 sm:max-w-lg sm:gap-4">
        {images.map((image, index) => (
          <button
            key={image.src}
            type="button"
            onClick={() => setActive(image)}
            className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-white/10 text-left transition hover:border-accent/50"
          >
            <Image
              src={image.src}
              alt={image.alt}
              fill
              priority={index === 0}
              className="object-cover transition duration-300 group-hover:scale-[1.03]"
              sizes="(max-width: 640px) 45vw, 220px"
            />
            {image.label ? (
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2.5 pb-2.5 pt-8 text-xs font-semibold uppercase tracking-wide text-white">
                {image.label}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        closedby="any"
        className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 open:flex open:items-center open:justify-center backdrop:bg-black/80"
        onClose={() => setActive(null)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setActive(null);
        }}
      >
        <div
          className="relative mx-4 w-full max-w-3xl rounded-2xl border border-white/10 bg-black/90 p-3 shadow-2xl backdrop-blur-sm sm:p-4"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <p id={titleId} className="text-sm font-medium text-white">
              {[active?.label, active?.alt].filter(Boolean).join(" · ")}
            </p>
            <button
              ref={closeRef}
              type="button"
              className="rounded-lg p-2 text-white hover:bg-white/10"
              onClick={() => setActive(null)}
              aria-label={t("lightboxClose")}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          {active ? (
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl sm:aspect-[4/3]">
              <Image
                src={active.src}
                alt={active.alt}
                fill
                className="object-contain"
                sizes="100vw"
                priority
              />
            </div>
          ) : null}
        </div>
      </dialog>
    </>
  );
}
