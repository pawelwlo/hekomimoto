import type { GalleryCategory } from "@/content/gallery";

export const MAX_FEATURED_HOME = 4;

export const GALLERY_CATEGORIES: GalleryCategory[] = [
  "hail",
  "parking",
  "vandalism",
  "classic",
];

export type GalleryImage = {
  id: string;
  src: string;
  fullSrc: string | null;
  beforeSrc: string | null;
  afterSrc: string | null;
  alt: string;
  sortOrder: number;
  category: GalleryCategory | null;
  /** Shown in the homepage 4-up featured grid */
  featuredOnHome: boolean;
  /** Order among homepage featured images (lower = earlier). */
  featuredSortOrder: number | null;
  /** Storage object paths owned by this item (deleted with the item). */
  storagePaths: string[];
  createdAt: string;
  updatedAt: string;
};

export type GalleryImageInput = {
  alt?: string;
  sortOrder?: number;
  category?: GalleryCategory | string | null;
  featuredOnHome?: boolean;
  featuredSortOrder?: number | null;
  src?: string;
  fullSrc?: string | null;
  beforeSrc?: string | null;
  afterSrc?: string | null;
};
