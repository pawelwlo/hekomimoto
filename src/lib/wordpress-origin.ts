import dns from "dns";
import https from "https";
import http from "http";
import { WORDPRESS_HOST } from "@/lib/wordpress-media";

export { WORDPRESS_HOST, proxyWordpressMediaUrl } from "@/lib/wordpress-media";

/**
 * After hekomimoto.com was pointed at Vercel/App Hosting, WordPress media
 * still lives on the old hosting IP. Force lookups for that host so admin
 * import/mirror can keep downloading until WP is decommissioned.
 */
export const WORDPRESS_LEGACY_IP =
  process.env.WORDPRESS_LEGACY_IP?.trim() || "94.152.152.239";

type LookupCallback = (
  err: NodeJS.ErrnoException | null,
  address: string | dns.LookupAddress[],
  family?: number,
) => void;

function legacyLookup(
  hostname: string,
  options: dns.LookupOneOptions | dns.LookupAllOptions | LookupCallback,
  callback?: LookupCallback,
): void {
  const cb = (typeof options === "function" ? options : callback) as LookupCallback;
  const opts = (typeof options === "function" ? {} : options) as
    | dns.LookupOneOptions
    | dns.LookupAllOptions;

  if (hostname === WORDPRESS_HOST || hostname === `www.${WORDPRESS_HOST}`) {
    if ((opts as dns.LookupAllOptions).all) {
      cb(null, [{ address: WORDPRESS_LEGACY_IP, family: 4 }]);
    } else {
      cb(null, WORDPRESS_LEGACY_IP, 4);
    }
    return;
  }

  dns.lookup(hostname, opts as dns.LookupOneOptions, cb as never);
}

export function shouldUseWordpressLegacyIp(url: string) {
  try {
    const host = new URL(url).hostname;
    return host === WORDPRESS_HOST || host === `www.${WORDPRESS_HOST}`;
  } catch {
    return false;
  }
}

/** Fetch a WordPress URL, pinning hekomimoto.com to the legacy hosting IP. */
export async function fetchWordpressUrl(
  url: string,
  init?: {
    headers?: Record<string, string>;
    redirect?: RequestRedirect;
  },
): Promise<Response> {
  if (!shouldUseWordpressLegacyIp(url)) {
    return fetch(url, {
      headers: init?.headers,
      redirect: init?.redirect ?? "follow",
    });
  }

  const maxRedirects = 5;
  let current = url;

  for (let i = 0; i < maxRedirects; i += 1) {
    const parsed = new URL(current);
    const transport = parsed.protocol === "http:" ? http : https;
    const headers = {
      Accept: "application/json, image/*, */*",
      "User-Agent":
        "HekomimotoSite/1.0 (+https://hekomimoto.com; wordpress-legacy)",
      Referer: "https://hekomimoto.com/",
      ...init?.headers,
    };

    const { statusCode, responseHeaders, body } = await new Promise<{
      statusCode: number;
      responseHeaders: http.IncomingHttpHeaders;
      body: Buffer;
    }>((resolve, reject) => {
      const req = transport.get(
        current,
        {
          headers,
          lookup: legacyLookup as typeof dns.lookup,
          servername: parsed.hostname,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
          res.on("end", () =>
            resolve({
              statusCode: res.statusCode ?? 0,
              responseHeaders: res.headers,
              body: Buffer.concat(chunks),
            }),
          );
          res.on("error", reject);
        },
      );
      req.on("error", reject);
    });

    if (
      statusCode >= 300 &&
      statusCode < 400 &&
      responseHeaders.location &&
      (init?.redirect ?? "follow") !== "manual"
    ) {
      current = new URL(String(responseHeaders.location), current).toString();
      continue;
    }

    const headerBag = new Headers();
    for (const [key, value] of Object.entries(responseHeaders)) {
      if (value == null) continue;
      if (Array.isArray(value)) {
        for (const item of value) headerBag.append(key, item);
      } else {
        headerBag.set(key, value);
      }
    }

    return new Response(new Uint8Array(body), {
      status: statusCode,
      headers: headerBag,
    });
  }

  throw new Error(`Too many redirects for ${url}`);
}
