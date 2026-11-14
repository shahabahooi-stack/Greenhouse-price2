import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/admin/users")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleAdminUsers } = await import("@/integrations/supabase/portal.server");
        return handleAdminUsers(request);
      },
      POST: async ({ request }) => {
        const { handleAdminUsers } = await import("@/integrations/supabase/portal.server");
        return handleAdminUsers(request);
      },
      PATCH: async ({ request }) => {
        const { handleAdminUsers } = await import("@/integrations/supabase/portal.server");
        return handleAdminUsers(request);
      },
      DELETE: async ({ request }) => {
        const { handleAdminUsers } = await import("@/integrations/supabase/portal.server");
        return handleAdminUsers(request);
      },
    },
  },
});
