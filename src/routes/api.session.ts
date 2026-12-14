import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/session")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleSession } = await import("@/integrations/store/portal.server");
        return handleSession(request);
      },
      POST: async ({ request }) => {
        const { handlePortalLogout } = await import("@/integrations/store/portal.server");
        return handlePortalLogout(request);
      },
    },
  },
});
