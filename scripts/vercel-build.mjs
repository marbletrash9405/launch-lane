// Builds Launch Lane for Vercel using the Build Output API:
//   .vercel/output/static            the website (Vite build)
//   .vercel/output/functions/api.func the Express API as one serverless function
//   .vercel/output/config.json       routing: /api/* -> function, everything else -> site
import { execSync } from "node:child_process";
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, ".vercel", "output");
const functionDir = path.join(output, "functions", "api.func");

function run(command, env = {}) {
  console.log(`\n> ${command}`);
  execSync(command, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });
}

// The Vercel Clerk integration names it NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.
const publishableKey =
  process.env.VITE_CLERK_PUBLISHABLE_KEY ||
  process.env.CLERK_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
if (!publishableKey) {
  throw new Error(
    "CLERK_PUBLISHABLE_KEY is not set. Add it in Vercel → Settings → Environment Variables, then redeploy.",
  );
}

await rm(output, { recursive: true, force: true });

// 1. Create/update the database tables on Vercel deploys (production and
//    preview). Additive changes only: drizzle stops and fails the build rather
//    than deleting data. Set SKIP_DB_PUSH=1 to turn this off.
if (process.env.VERCEL && process.env.DATABASE_URL && process.env.SKIP_DB_PUSH !== "1") {
  run("pnpm --filter @workspace/db run push");
}

// 2. Website
run("pnpm --filter @workspace/launch-lane run build", {
  BASE_PATH: "/",
  NODE_ENV: "production",
  VITE_CLERK_PUBLISHABLE_KEY: publishableKey,
});
await cp(path.join(root, "artifacts/launch-lane/dist/public"), path.join(output, "static"), { recursive: true });

// 3. API function
run(`node artifacts/api-server/build.mjs --vercel "${functionDir}"`, { NODE_ENV: "production" });
await writeFile(
  path.join(functionDir, ".vc-config.json"),
  JSON.stringify({ runtime: "nodejs22.x", handler: "index.mjs", launcherType: "Nodejs", shouldAddHelpers: false }, null, 2),
);

// 4. Routing and security headers. The publishable key contains Clerk's host.
const clerkHost = Buffer.from(publishableKey.split("_")[2] ?? "", "base64").toString().replace(/\$$/, "");
if (!/^[a-z0-9.-]+$/i.test(clerkHost)) throw new Error("The Clerk publishable key is not valid.");
const securityHeaders = {
  "content-security-policy": [
    "default-src 'self'",
    // *.protect.clerk.com is Clerk's sign-up abuse check; without it sign-up is refused.
    // Its connections use ports other than 443, hence ":*".
    `script-src 'self' https://${clerkHost} https://challenges.cloudflare.com https://*.protect.clerk.com`,
    `connect-src 'self' https://${clerkHost} https://*.protect.clerk.com:*`,
    "img-src 'self' data: blob: https://img.clerk.com",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "worker-src 'self' blob:",
    "frame-src https://challenges.cloudflare.com https://*.protect.clerk.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    `form-action 'self' https://${clerkHost}`,
  ].join("; "),
  "x-frame-options": "DENY",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "strict-transport-security": "max-age=31536000",
};
await mkdir(output, { recursive: true });
await writeFile(
  path.join(output, "config.json"),
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: "^/.*$", headers: securityHeaders, continue: true },
        // Browsers keep a saved page's old security headers even after they change
        // (a 304 reply doesn't replace them), so pages are never saved.
        { src: "^/(?!api/|assets/|.*\\.[a-z]+$).*$", headers: { "cache-control": "no-store" }, continue: true },
        { src: "^/assets/(.*)$", headers: { "cache-control": "public, max-age=31536000, immutable" }, continue: true },
        { src: "^/api(?:/.*)?$", dest: "/api" },
        { handle: "filesystem" },
        { src: "^/assets/.*$", status: 404 },
        { src: "^/.*$", dest: "/index.html" },
      ],
    },
    null,
    2,
  ),
);
console.log("\nVercel build output ready in .vercel/output");
