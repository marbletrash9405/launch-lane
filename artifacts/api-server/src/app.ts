import express, { type ErrorRequestHandler, type Express } from "express";
import { clerkMiddleware } from "@clerk/express";
import { createRateLimiter } from "./lib/rate-limit";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

// The Vercel Clerk integration names the publishable key
// NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY; @clerk/express reads CLERK_PUBLISHABLE_KEY.
if (!process.env.CLERK_PUBLISHABLE_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
  process.env.CLERK_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
}

const app: Express = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

// The site and API share one address, so no other website may use this API.
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const origin = req.get("origin");
  if (origin && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const host = (req.get("x-forwarded-host") || req.get("host") || "").split(",")[0].trim().toLowerCase();
    let originHost = "";
    try {
      originHost = new URL(origin).host.toLowerCase();
    } catch {
      // "null" or a malformed origin is refused below.
    }
    if (!originHost || originHost !== host) {
      res.status(403).json({ error: "This request must come from the Launch Lane website." });
      return;
    }
  }
  next();
});
const writeLimiter = createRateLimiter({
  name: "write",
  windowMs: 10 * 60 * 1000,
  limit: 300,
  message: "Too many requests. Please wait a few minutes and try again.",
});
app.use("/api", (req, res, next) =>
  ["GET", "HEAD", "OPTIONS"].includes(req.method) ? next() : writeLimiter(req, res, next),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
const guardianApprovalLimiter = createRateLimiter({
  name: "guardian-link",
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: "Too many attempts. Please wait a few minutes and try again.",
});
app.use("/api/guardian/approvals", guardianApprovalLimiter);

// Reads CLERK_SECRET_KEY and CLERK_PUBLISHABLE_KEY from the environment.
app.use(
  clerkMiddleware({
    publishableKey: process.env.CLERK_PUBLISHABLE_KEY,
    secretKey: process.env.CLERK_SECRET_KEY,
  }),
);

app.use("/api", router);

// Never show visitors internal error details.
app.use(((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = Number(error?.status) >= 400 && Number(error?.status) < 500 ? Number(error.status) : 500;
  if (status === 500) req.log?.error({ err: error }, "Unhandled API error");
  res.status(status).json({ error: status === 500 ? "Something went wrong. Please try again." : "That request couldn't be read." });
}) as ErrorRequestHandler);

export default app;
