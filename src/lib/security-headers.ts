/** Applied per HTML document. TanStack uses the same nonce for hydration and streaming. */
export function documentHeaders(nonce: string, backend: string) {
  const connections = ["'self'"];
  if (backend) {
    const url = new URL(backend);
    connections.push(url.origin, url.origin.replace(/^http/, "ws"));
  }
  return {
    "Cache-Control": "private, no-store",
    "Content-Security-Policy": [
      "default-src 'self'",
      "base-uri 'none'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      `script-src 'self' 'nonce-${nonce}'`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      `connect-src ${connections.join(" ")}`,
    ].join("; "),
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
  };
}
