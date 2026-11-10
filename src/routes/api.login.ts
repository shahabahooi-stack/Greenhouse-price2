import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/login")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handlePortalLogin } = await import("@/integrations/supabase/portal.server");
        return handlePortalLogin(request);
      },
    },
  },
});
