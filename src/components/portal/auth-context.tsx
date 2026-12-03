import { createContext, useContext, type ReactNode } from "react";
import type { AppRole, ModulePermissions, RecordPermissions } from "@/integrations/supabase/roles";

export type PortalAuth = {
  userId: string;
  email: string;
  displayName: string;
  role: AppRole;
  permissions: ModulePermissions;
  recordPermissions: RecordPermissions;
  profilePhoto?: string;
};

const PortalAuthContext = createContext<PortalAuth | null>(null);

export function PortalAuthProvider({
  value,
  children,
}: {
  value: PortalAuth | null;
  children: ReactNode;
}) {
  return <PortalAuthContext.Provider value={value}>{children}</PortalAuthContext.Provider>;
}

export function usePortalAuth() {
  return useContext(PortalAuthContext);
}
