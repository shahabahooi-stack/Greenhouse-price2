import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/api/ai-review')({ server: { handlers: {
  POST: async ({ request }) => {
    const { handleReview } = await import('@/lib/ai/review.server');
    return handleReview(request);
  },
} } });