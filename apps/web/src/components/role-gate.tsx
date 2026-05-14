"use client";

import { useMe, type OperatorRole } from "@/hooks/use-me";

interface RoleGateProps {
  roles: OperatorRole[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function RoleGate({ roles, children, fallback = null }: RoleGateProps) {
  const { me, loading } = useMe();
  if (loading) return null;
  if (!me) return null;
  if (!roles.includes(me.role)) return <>{fallback}</>;
  return <>{children}</>;
}
