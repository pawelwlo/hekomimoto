export const MAX_FEATURED_HOME = 4;

export type GalleryImage = {
  id: string;
  src: string;
  fullSrc: string | null;
  beforeSrc: string | null;
  afterSrc: string | null;
  alt: string;
  sortOrder: number;
  /** Shown in the homepage 4-up featured grid */
  featuredOnHome: boolean;
  /** Storage object paths owned by this item (deleted with the item). */
  storagePaths: string[];
  createdAt: string;
  updatedAt: string;
};

export type GalleryImageInput = {
  alt?: string;
  sortOrder?: number;
  featuredOnHome?: boolean;
  src?: string;
  fullSrc?: string | null;
  beforeSrc?: string | null;
  afterSrc?: string | null;
};
