import { auth, defineMcp } from '@lovable.dev/mcp-js';
import validateDimensions from './tools/validate-dimensions';
import greenhouseLayout from './tools/greenhouse-layout';

const projectRef = import.meta.env['VITE_SUPABASE_PROJECT_ID'] ?? 'project-ref-unset';
export default defineMcp({
  name: 'greenhouse-price-garden', title: 'Greenhouse Price Garden', version: '0.1.0',
  instructions: 'Validate supplied greenhouse dimensions and describe geometric layout. These tools do not access browser-local projects or prices, calculate final quotes, or authorize engineering issuance. Corridor metrage remains incomplete. Use browser-local tools in the open app to read its currently visible quote.',
  auth: auth.oauth.issuer({ issuer: `https://${projectRef}.supabase.co/auth/v1`, acceptedAudiences: 'authenticated', requireOAuthClientClaim: true }),
  tools: [validateDimensions, greenhouseLayout],
});