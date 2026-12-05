import { NextResponse } from "next/server";

/**
 * Digital Asset Links, served at /.well-known/assetlinks.json (see the rewrite in next.config.mjs).
 * Proves to Android that the FIREpath Play app and this website belong together, so the app opens
 * full-screen without a browser address bar.
 *
 * Fingerprints are public (this file is served to everyone), so the known keys live here:
 *   - Play app signing key (Play Console → Test and release → App integrity → App signing, "Classical key")
 *   - upload key (signs our .aab; also used for side-loaded test APKs)
 * Optional extra keys in the hosting environment:
 *   ANDROID_PACKAGE_NAME          overrides the package name
 *   ANDROID_SHA256_FINGERPRINTS   comma-separated, added to the keys below
 */
export const dynamic = "force-dynamic"; // read env at request time, so a redeploy isn't needed after setting it

const PACKAGE_NAME = "com.firepathapp.app";
const KNOWN_FINGERPRINTS = [
  "87:5B:CC:7D:AC:B8:6E:C4:EA:4C:C3:7F:10:87:4F:F4:48:20:A8:25:EF:0D:6B:3F:94:85:55:56:C1:C5:82:D2", // Play app signing key
  "47:9E:2B:2A:C8:6F:85:54:54:80:26:E7:28:BA:AA:33:6D:13:39:5B:3B:12:35:E0:B6:97:FA:DE:45:24:66:27", // Play app signing, post-quantum key (beta)
  "AF:2D:2D:5E:00:12:54:D5:3D:78:7F:72:E2:B2:8D:BD:BA:BF:83:00:CA:1D:F6:EF:1C:42:07:C6:8D:AA:14:6A", // upload key
];
const VALID = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

export function GET() {
  const packageName = process.env.ANDROID_PACKAGE_NAME?.trim() || PACKAGE_NAME;
  const fromEnv = (process.env.ANDROID_SHA256_FINGERPRINTS ?? "").split(",").map(value => value.trim().toUpperCase());
  const fingerprints = [...new Set([...KNOWN_FINGERPRINTS, ...fromEnv])].filter(value => VALID.test(value));

  const body = [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: packageName, sha256_cert_fingerprints: fingerprints } }];
  return NextResponse.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}
