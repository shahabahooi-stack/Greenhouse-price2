import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/project-location")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authorizePortalUser } = await import("@/integrations/supabase/portal.server");
        const authorization = await authorizePortalUser(request);
        if (!authorization.ok) return authorization.response;
        const { handleProjectLocation } = await import("@/lib/project-location.server");
        return handleProjectLocation(request);
      },
    },
  },
});
