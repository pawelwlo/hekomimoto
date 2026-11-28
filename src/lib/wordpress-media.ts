export const WORDPRESS_HOST = "hekomimoto.com";

/**
 * Browser requests to hekomimoto.com hit Vercel now, so WordPress uploads
 * must go through /api/wp-media (server fetch pinned to the legacy IP).
 */
export function proxyWordpressMediaUrl(
  src: string | null | undefined,
): string | undefined {
  if (!src) return src ?? undefined;
  try {
    const url = new URL(src, `https://${WORDPRESS_HOST}`);
    if (
      (url.hostname === WORDPRESS_HOST ||
        url.hostname === `www.${WORDPRESS_HOST}`) &&
      url.pathname.startsWith("/wp-content/uploads/")
    ) {
      url.protocol = "https:";
      url.hostname = WORDPRESS_HOST;
      return `/api/wp-media?src=${encodeURIComponent(url.toString())}`;
    }
  } catch {
    // keep original
  }
  return src;
}
