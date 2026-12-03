/** @type {import('next').NextConfig} */
const nextConfig = {
  // Lets a phone on the same Wi-Fi load the dev server (development only; ignored in production builds).
  allowedDevOrigins: ["192.168.1.2"],
  async rewrites() {
    // Android app ↔ website verification for the Google Play app (values come from env, see app/api/assetlinks).
    return [{ source: "/.well-known/assetlinks.json", destination: "/api/assetlinks" }];
  },
  async redirects() {
    // Log month and Budget were merged into one "This month" page.
    return [
      { source: "/check-in", destination: "/month", permanent: false },
      { source: "/budget", destination: "/month", permanent: false },
    ];
  },
  async headers() {
    // Security headers for every page. Users keep financial data here, so:
    // - HSTS: browsers only ever use HTTPS for this domain (2 years, incl. www).
    // - frame-ancestors 'none' + X-Frame-Options: no other site can embed FIREpath to trick clicks (clickjacking).
    // - nosniff, strict referrer: files are never misread as scripts; full URLs aren't leaked to other sites.
    // - Permissions-Policy: only the microphone (voice entry) is ever allowed, and only for this site.
    // The CSP below deliberately doesn't restrict scripts yet (Google sign-in, Razorpay Checkout and Next.js need them);
    // it blocks plugins, <base> hijacking and form posts to other sites.
    const security = [
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self), payment=(self \"https://api.razorpay.com\"), usb=(), interest-cohort=()" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self' https://accounts.google.com https://*.supabase.co https://api.razorpay.com; upgrade-insecure-requests" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
    ];
    return [
      { source: "/:path*", headers: security },
      // The service worker must always be re-checked so updates reach installed apps quickly.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }, { key: "Service-Worker-Allowed", value: "/" }] },
    ];
  },
};
export default nextConfig;
