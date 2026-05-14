import type { Response } from "express";

const isProd = process.env.NODE_ENV === "production";

// Separate cookie name from operator/customer cookies so each session is
// scoped to its own surface (no cross-portal token leakage).
export const SUPPLIER_ACCESS_COOKIE = "cg_supplier";

export function setSupplierCookie(res: Response, token: string, maxAgeSec: number) {
  res.cookie(SUPPLIER_ACCESS_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: maxAgeSec * 1000,
    path: "/",
  });
}

export function clearSupplierCookie(res: Response) {
  res.clearCookie(SUPPLIER_ACCESS_COOKIE, { path: "/" });
}
