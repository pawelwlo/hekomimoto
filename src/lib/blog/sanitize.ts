import { proxyWordpressMediaUrl } from "@/lib/wordpress-media";

const WP_ORIGIN = "https://hekomimoto.com";

function rewriteBlogMediaUrl(raw: string) {
  const absolute = raw.startsWith("/") ? `${WP_ORIGIN}${raw}` : raw;
  return proxyWordpressMediaUrl(absolute) ?? absolute;
}

/** Former workshop address still present in imported WordPress posts. */
const LEGACY_ADDRESS_PATTERNS = [
  /Suchy\s+Las\s*,?\s*ul\.?\s*Szyszkowa\s*7(?:\s*,?\s*tel\.?\s*601[\s\-]?416[\s\-]?332)?/gi,
  /\bul\.?\s*Szyszkowa\s*7(?:\s*,?\s*tel\.?\s*601[\s\-]?416[\s\-]?332)?/gi,
];

/** Remove outdated Suchy Las address (and trailing phone) from imported WP copy. */
export function stripLegacyWorkshopAddress(text: string) {
  let out = text;
  for (const pattern of LEGACY_ADDRESS_PATTERNS) {
    out = out.replace(pattern, "");
  }
  return out
    .replace(/[ \t]+\./g, ".")
    .replace(/\.\s*\./g, ".")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;!?])/g, "$1")
    .replace(/\s+(<\/(?:p|div|li|h[1-6])>)/gi, "$1")
    .replace(/(<\/p>)\s*(<p\b[^>]*>)\s*<\/p>/gi, "$1")
    .replace(/<p\b[^>]*>\s*<\/p>/gi, "")
    .trim();
}

/** Light HTML cleanup for admin/WP content before save/display. */
export function sanitizeBlogHtml(html: string) {
  return stripLegacyWorkshopAddress(
    html
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
      .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
      .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, "")
      .replace(/\son\w+\s*=\s*[^\s>]+/gi, "")
      .replace(/javascript:/gi, ""),
  );
}

/**
 * Prepare WP HTML for rendering on our domain:
 * - sanitize
 * - rewrite /wp-content uploads through /api/wp-media (legacy host IP)
 * - set referrerpolicy=no-referrer so host.pl hotlink protection does not 403
 */
function rewriteSrcset(value: string) {
  return value
    .split(",")
    .map((part) => {
      const trimmed = part.trim();
      if (!trimmed) return trimmed;
      const bits = trimmed.split(/\s+/);
      const url = bits[0] ?? "";
      const descriptor = bits.slice(1).join(" ");
      const next = rewriteBlogMediaUrl(url);
      return descriptor ? `${next} ${descriptor}` : next;
    })
    .join(", ");
}

function normalizeComparableText(value: string) {
  return stripHtml(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/[.…\"“”„'«»]+/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function textsOverlap(a: string, b: string) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.startsWith(b) || b.startsWith(a)) return true;
  const prefixLen = Math.min(72, a.length, b.length);
  if (prefixLen < 24) return false;
  return a.slice(0, prefixLen) === b.slice(0, prefixLen);
}

/**
 * Drop the first meaningful body <p> when it repeats the excerpt shown above.
 */
export function stripLeadingDuplicateExcerpt(html: string, excerpt: string) {
  const excerptText = normalizeComparableText(excerpt);
  if (excerptText.length < 24) return html;

  let remaining = html;

  // Walk leading paragraphs; skip empty ones, remove the first that matches excerpt.
  for (let i = 0; i < 6; i += 1) {
    const match = remaining.match(
      /^(\s*(?:<(?:div|span|section)[^>]*>\s*)*)(<p\b[^>]*>)([\s\S]*?)(<\/p>)(\s*)/i,
    );
    if (!match) break;

    const [full, , , inner = ""] = match;
    const paraText = normalizeComparableText(inner);

    if (!paraText) {
      remaining = remaining.slice(full.length);
      continue;
    }

    if (textsOverlap(paraText, excerptText)) {
      return remaining.slice(full.length).replace(/^\s+/, "");
    }

    // First real paragraph is unique — keep original content.
    return html;
  }

  return html;
}

export function prepareBlogHtml(html: string, excerpt?: string | null) {
  let out = sanitizeBlogHtml(html);
  if (excerpt) {
    out = stripLeadingDuplicateExcerpt(out, excerpt);
  }

  out = out.replace(
    /(src|href)=(["'])([^"']+)\2/gi,
    (match, attr: string, quote: string, value: string) => {
      if (
        !/\/wp-content\/uploads\//i.test(value) &&
        !value.startsWith("/wp-content/")
      ) {
        return match;
      }
      return `${attr}=${quote}${rewriteBlogMediaUrl(value)}${quote}`;
    },
  );

  out = out.replace(
    /srcset=(["'])([^"']+)\1/gi,
    (_match, quote: string, value: string) =>
      `srcset=${quote}${rewriteSrcset(value)}${quote}`,
  );

  out = out.replace(/<img\b([^>]*?)>/gi, (_match, attrs: string) => {
    let next = attrs;
    if (!/referrerpolicy=/i.test(next)) {
      next += ' referrerpolicy="no-referrer"';
    }
    if (!/\balt=/i.test(next)) {
      next += ' alt=""';
    }
    return `<img${next}>`;
  });

  return out;
}

/** First <img src> in HTML — fallback cover when WP featured media is missing. */
export function firstImageSrc(html: string): string | null {
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (!match?.[1]) return null;
  const src = match[1];
  if (src.startsWith("/wp-content/")) return `${WP_ORIGIN}${src}`;
  return src;
}

/** Decode common WP / HTML entities in plain-text fields (titles, excerpts). */
export function decodeHtmlEntities(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&#8211;|&ndash;/gi, "–")
    .replace(/&#8212;|&mdash;/gi, "—")
    .replace(/&#8222;|&bdquo;/gi, "„")
    .replace(/&#8220;|&ldquo;/gi, "“")
    .replace(/&#8221;|&rdquo;/gi, "”")
    .replace(/&#8216;|&lsquo;/gi, "‘")
    .replace(/&#8217;|&rsquo;/gi, "’")
    .replace(/&#8230;|&hellip;/gi, "…")
    .replace(/&#038;|&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code: string) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCodePoint(n) : _;
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const n = Number.parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : _;
    });
}

export function stripHtml(html: string) {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export function slugify(input: string) {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
