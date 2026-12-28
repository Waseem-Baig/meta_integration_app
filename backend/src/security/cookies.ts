import type { Request, Response } from "express";

export const SESSION_COOKIE_NAME = "meta_session";
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days

export const PENDING_FB_COOKIE_NAME = "meta_fb_pending";
const PENDING_FB_MAX_AGE_SECONDS = 10 * 60; // 10 minutes

/**
 * Parses a raw HTTP `Cookie` header ("a=1; hc_session=meta.xxx") into a key-value map.
 * Works for both Express requests and raw Node HTTP WebSocket upgrade requests.
 */
export function parseCookieHeader(
  cookieHeader: string | undefined,
): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex === -1) continue;

    const name = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!name) continue;

    try {
      cookies[name] = decodeURIComponent(rawValue);
    } catch {
      cookies[name] = rawValue;
    }
  }

  return cookies;
}

export function getSessionCookie(
  cookieHeader: string | undefined,
): string | null {
  const cookies = parseCookieHeader(cookieHeader);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function getCookieOptions(req: Request) {
  const forwardedProto = req.headers["x-forwarded-proto"];
  const isHttps =
    req.secure ||
    forwardedProto === "https" ||
    process.env.NODE_ENV === "production";

  // Default "lax" for same-origin / proxied setups; allow "none" if frontend is on a separate HTTPS domain
  const sameSiteEnv = process.env.COOKIE_SAME_SITE?.toLowerCase();
  const sameSite: "lax" | "strict" | "none" =
    sameSiteEnv === "none" && isHttps
      ? "none"
      : sameSiteEnv === "strict"
        ? "strict"
        : "lax";

  return {
    httpOnly: true,
    secure: isHttps,
    sameSite,
    path: "/",
  } as const;
}

export function setSessionCookie(
  res: Response,
  token: string,
  req: Request,
): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    ...getCookieOptions(req),
    maxAge: SESSION_MAX_AGE_SECONDS * 1000, // Express takes milliseconds
  });
}

export function clearSessionCookie(res: Response, req: Request): void {
  res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions(req));
}

export function getPendingFbCookie(
  cookieHeader: string | undefined,
): string | null {
  const cookies = parseCookieHeader(cookieHeader);
  return cookies[PENDING_FB_COOKIE_NAME] || null;
}

export function setPendingFbCookie(
  res: Response,
  encryptedValue: string,
  req: Request,
): void {
  res.cookie(PENDING_FB_COOKIE_NAME, encryptedValue, {
    ...getCookieOptions(req),
    maxAge: PENDING_FB_MAX_AGE_SECONDS * 1000,
  });
}

export function clearPendingFbCookie(res: Response, req: Request): void {
  res.clearCookie(PENDING_FB_COOKIE_NAME, getCookieOptions(req));
}