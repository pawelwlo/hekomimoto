import { unstable_noStore as noStore } from "next/cache";
import type { GalleryImage } from "@/lib/gallery/types";

export type GalleryCategory = "hail" | "parking" | "vandalism" | "classic";

export type GalleryItem = {
  id: string;
  /** Optional when images come without damage-type taxonomies */
  category?: GalleryCategory;
  src: string;
  /** Higher-res URL for lightbox; falls back to src */
  fullSrc?: string;
  /** Optional paired before image; when omitted, lightbox shows a single photo */
  beforeSrc?: string;
  afterSrc?: string;
  alt: string;
  width?: number;
  height?: number;
};

/** Hero background — keep local for LCP; Instagram https://www.instagram.com/p/Bzz_7fShY4A/ */
export const heroImage = "/images/hero/home-bg.jpg";

/** Workshop / about fallback from local galeria */
export const workshopImageFallback = "/images/galeria/20251210_135944.jpg";

export const teamImages: string[] = [];

const G = "/images/galeria";

/** Before/after pair used on the vandalism service hero */
export const vandalismHeroPair = {
  before: {
    src: `${G}/20230110_100342.jpg`,
    alt: "MINI — wgniecenie błotnika tylnego przed PDR",
  },
  after: {
    src: `${G}/20230110_145529.jpg`,
    alt: "MINI — wgniecenie błotnika tylnego po PDR",
  },
} as const;

/** Before/after pair used on the parking-dents service hero */
export const parkingHeroPair = {
  before: {
    src: `${G}/20260119_140242.jpg`,
    alt: "Czerwone Volvo — wgniecenie drzwi przed PDR",
  },
  after: {
    src: `${G}/20260119_134245.jpg`,
    alt: "Czerwone Volvo — drzwi po usunięciu wgniecenia PDR",
  },
} as const;

/** Single image used on the mobile PDR service hero */
export const mobileHeroImage = {
  src: `${G}/20260918_095238.jpg`,
  alt: "Czerwone Ferrari na podnośniku w warsztacie Hekomimoto",
} as const;

/** Before/after pair used on the hail service hero */
export const hailHeroPair = {
  before: {
    src: `${G}/44902.jpg`,
    alt: "Czerwona karoseria — lokalne wgniecenia z miarką Autoonline",
  },
  after: {
    src: `${G}/44903.jpg`,
    alt: "Czerwona blacha — pofalowania widoczne w odbiciu lampy",
  },
} as const;

/** Local gallery fallback — `public/images/galeria` */
export const localGalleryItems: GalleryItem[] = [
  {
    id: "mini-rear-quarter",
    category: "vandalism",
    src: vandalismHeroPair.after.src,
    beforeSrc: vandalismHeroPair.before.src,
    afterSrc: vandalismHeroPair.after.src,
    alt: "MINI — wgniecenie błotnika tylnego przed i po PDR",
    width: 887,
    height: 1920,
  },
  {
    id: "aston-pdr-light",
    src: `${G}/20251210_135944.jpg`,
    alt: "Srebrny coupe w warsztacie z lampą PDR nad bagażnikiem",
    width: 1920,
    height: 1081,
  },
  {
    id: "green-quarter-pdr",
    src: `${G}/20251212_070334.jpg`,
    alt: "Zielony metalik — kontrola blachy lampą PDR przy tylnym błotniku",
    width: 1081,
    height: 1920,
  },
  {
    id: "volvo-red-door",
    category: "parking",
    src: parkingHeroPair.after.src,
    beforeSrc: parkingHeroPair.before.src,
    afterSrc: parkingHeroPair.after.src,
    alt: "Czerwone Volvo — wgniecenie drzwi przed i po PDR",
    width: 1081,
    height: 1920,
  },
  {
    id: "ferrari-lift",
    src: mobileHeroImage.src,
    alt: mobileHeroImage.alt,
    width: 1440,
    height: 1920,
  },
  {
    id: "red-hail-panel",
    category: "hail",
    src: hailHeroPair.before.src,
    beforeSrc: hailHeroPair.before.src,
    afterSrc: hailHeroPair.after.src,
    alt: "Czerwona karoseria — wgniecenia po gradobiciu",
    width: 1440,
    height: 1920,
  },
];

function proxyWordpressMediaUrl(src: string | null | undefined) {
  if (!src) return src ?? undefined;
  try {
    const url = new URL(src, "https://hekomimoto.com");
    if (
      (url.hostname === "hekomimoto.com" ||
        url.hostname === "www.hekomimoto.com") &&
      url.pathname.startsWith("/wp-content/uploads/")
    ) {
      return `/api/wp-media?src=${encodeURIComponent(url.toString())}`;
    }
  } catch {
    // keep original
  }
  return src;
}

function toGalleryItem(image: GalleryImage): GalleryItem {
  const local = localGalleryItems.find((item) => item.id === image.id);
  return {
    id: image.id,
    category: image.category ?? local?.category,
    src: proxyWordpressMediaUrl(image.src) ?? image.src,
    fullSrc: proxyWordpressMediaUrl(image.fullSrc) ?? undefined,
    beforeSrc: proxyWordpressMediaUrl(image.beforeSrc) ?? undefined,
    afterSrc: proxyWordpressMediaUrl(image.afterSrc) ?? undefined,
    alt: image.alt,
  };
}

function normalizeSrc(src: string) {
  try {
    const url = new URL(src, "https://hekomimoto.com");
    return `${url.origin}${url.pathname}`.replace(/\/$/, "");
  } catch {
    return src.split("?")[0] ?? src;
  }
}

/** Prefer managed/local items, then append WordPress images that aren't duplicates. */
function mergeGalleryItems(
  primary: GalleryItem[],
  previous: GalleryItem[],
): GalleryItem[] {
  const seen = new Set(primary.map((item) => normalizeSrc(item.src)));
  const extras = previous.filter((item) => {
    const key = normalizeSrc(item.src);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return [...primary, ...extras];
}

/** Public gallery: admin-managed Firestore list (includes imported WordPress photos). */
export async function getGalleryItems(): Promise<GalleryItem[]> {
  noStore();
  try {
    const { listGalleryImages } = await import("@/lib/gallery/store");
    const images = await listGalleryImages();
    if (images.length > 0) return images.map(toGalleryItem);
  } catch (error) {
    console.error("[gallery] Firestore list failed, using local+WP fallback", error);
  }

  // Before first admin sync — show local files plus live WordPress media.
  const wordpress = await import("@/lib/wordpress")
    .then((m) => m.fetchWpGalleryItems())
    .catch((error) => {
      console.error("[gallery] WordPress fetch failed", error);
      return [] as GalleryItem[];
    });
  return mergeGalleryItems(localGalleryItems, wordpress);
}

/** Homepage featured strip — admin-marked images (max 4). */
export async function getFeaturedHomeGalleryItems(): Promise<GalleryItem[]> {
  noStore();
  try {
    const { listFeaturedHomeImages, listGalleryImages } = await import(
      "@/lib/gallery/store"
    );
    const featured = await listFeaturedHomeImages();
    if (featured.length > 0) return featured.map(toGalleryItem);

    // Gallery is live but nothing is starred — respect that (show none).
    const all = await listGalleryImages();
    if (all.length > 0) return [];
  } catch (error) {
    console.error(
      "[gallery] featured list failed, using local fallback",
      error,
    );
  }
  // Fresh install / Firestore unavailable — local preview only.
  return localGalleryItems.slice(0, 4);
}
