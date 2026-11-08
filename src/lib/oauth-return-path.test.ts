import { describe, expect, it } from 'vitest';
import { oauthReturnPath } from './oauth-return-path';
describe('OAuth return boundary', () => {
  it('preserves consent authorization and fragment', () => {
    expect(oauthReturnPath('/.lovable/oauth/consent?authorization_id=test#decision')).toBe('/.lovable/oauth/consent?authorization_id=test#decision');
  });
  it('rejects external and malformed destinations', () => {
    for (const value of ['//outside.invalid', '/\\outside.invalid/', 'https://outside.invalid', '/login\n', undefined]) expect(oauthReturnPath(value)).toBe('/');
  });
});