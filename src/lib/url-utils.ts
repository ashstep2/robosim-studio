/**
 * URL utilities for handling CDN proxying
 */

const WORLD_LABS_CDN = "https://cdn.marble.worldlabs.ai";

/**
 * Convert a World Labs CDN URL to use our proxy to avoid CORS issues
 *
 * @example
 * ```typescript
 * const url = "https://cdn.marble.worldlabs.ai/abc/xyz.spz";
 * const proxied = proxyCdnUrl(url);
 * // Returns: "/cdn-proxy/abc/xyz.spz"
 * ```
 */
export function proxyCdnUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;

  if (url.startsWith(WORLD_LABS_CDN)) {
    return url.replace(WORLD_LABS_CDN, "/cdn-proxy");
  }

  return url;
}

/**
 * Proxy all CDN URLs in a world's assets
 */
export function proxyWorldAssetUrls<T extends Record<string, unknown>>(assets: T): T {
  if (!assets) return assets;

  const proxied = { ...assets };

  // Helper to recursively proxy URLs in an object
  function proxyUrls(obj: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === "string" && value.startsWith(WORLD_LABS_CDN)) {
        result[key] = proxyCdnUrl(value);
      } else if (value && typeof value === "object" && !Array.isArray(value)) {
        result[key] = proxyUrls(value as Record<string, unknown>);
      } else {
        result[key] = value;
      }
    }

    return result;
  }

  return proxyUrls(proxied) as T;
}
