import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/model-access")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleModelAccess } = await import("@/lib/model-access.server");
        return handleModelAccess(request);
      },
    },
  },
});
