import { WORDPRESS_HOST } from "@/lib/wordpress-media";

export function isOwnedStorageUrl(src: string) {
  if (src.startsWith("/")) {
    // Site-local assets (e.g. /images/…) are already owned; relative
    // /wp-content/… still needs mirroring.
    return !src.startsWith("/wp-content/");
  }
  return /firebasestorage\.googleapis\.com|storage\.googleapis\.com|\.firebasestorage\.app/i.test(
    src,
  );
}

export function needsRemoteMirrorUrl(src: string | null | undefined) {
  return Boolean(src) && !isOwnedStorageUrl(String(src));
}

/** Absolute https URL for downloadable remote media (or null). */
export function normalizeRemoteMediaUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("data:")) return null;
  if (isOwnedStorageUrl(trimmed)) return null;

  try {
    const url = new URL(trimmed, `https://${WORDPRESS_HOST}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;

    if (
      url.hostname === WORDPRESS_HOST ||
      url.hostname === `www.${WORDPRESS_HOST}`
    ) {
      if (!url.pathname.startsWith("/wp-content/uploads/")) return null;
      url.protocol = "https:";
      url.hostname = WORDPRESS_HOST;
      return url.toString();
    }

    if (/\.(jpe?g|png|gif|webp|avif)(\?|$)/i.test(url.pathname)) {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function mediaUrlRewriteVariants(remoteUrl: string): string[] {
  const variants = new Set<string>([remoteUrl]);
  try {
    const url = new URL(remoteUrl, `https://${WORDPRESS_HOST}`);
    const pathWithSearch = `${url.pathname}${url.search}`;
    variants.add(pathWithSearch);
    for (const host of [WORDPRESS_HOST, `www.${WORDPRESS_HOST}`]) {
      for (const protocol of ["https:", "http:"]) {
        url.protocol = protocol;
        url.hostname = host;
        variants.add(url.toString());
      }
    }
  } catch {
    // keep original only
  }
  return [...variants];
}
