import type { Response } from "express";

const isProd = process.env.NODE_ENV === "production";

// Distinct cookie name keeps the customer portal session isolated from
// operator + supplier sessions (no cross-portal token reuse).
export const CUSTOMER_ACCESS_COOKIE = "cg_customer";

export function setCustomerCookie(res: Response, token: string, maxAgeSec: number) {
  res.cookie(CUSTOMER_ACCESS_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: maxAgeSec * 1000,
    path: "/",
  });
}

export function clearCustomerCookie(res: Response) {
  res.clearCookie(CUSTOMER_ACCESS_COOKIE, { path: "/" });
}
