"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";

export type OperatorRole = "ADMIN" | "MANAGER" | "OPERATOR" | "SUPPLIER_COORDINATOR" | "READ_ONLY";

export interface Me {
  id: string;
  email: string;
  fullName: string;
  role: OperatorRole;
  status: string;
  avatarUrl: string | null;
  twoFaEnabled: boolean;
  language: string;
  phoneE164?: string | null;
  lastLoginAt?: string | null;
  lastSeenAt?: string | null;
}

let cache: Me | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export function invalidateMe() {
  cache = null;
  notify();
}

export function useMe() {
  const [me, setMe] = useState<Me | null>(cache);
  const [loading, setLoading] = useState(!cache);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Me>("/operators/me");
      cache = data;
      setMe(data);
      setError(null);
    } catch (e: any) {
      setError(e?.response?.data?.message ?? "Failed to load profile");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!cache) {
      refetch();
    }
    const listener = () => setMe(cache);
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, [refetch]);

  return { me, loading, error, refetch };
}

export function hasRole(me: Me | null, ...roles: OperatorRole[]): boolean {
  if (!me) return false;
  return roles.includes(me.role);
}
