/**
 * Type aliases kept so the portal components can keep referring to the shapes they
 * were written against while the storage layer is this site's own D1/R2 backend.
 */
export { supabase } from "@/integrations/store/client";
export type { StoreError, StoreResult } from "@/integrations/store/client";
export type { Database, Json } from "@/integrations/store/database-types";

export type SupabaseClient<_Database = unknown> = typeof import("@/integrations/store/client").supabase;
