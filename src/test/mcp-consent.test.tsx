import { describe, expect, it, vi, beforeEach } from 'vitest';
import { Route } from '@/routes/[.]lovable.oauth.consent';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

const sdk = vi.hoisted(() => ({ approve: vi.fn(), deny: vi.fn(), details: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { oauth: {
  getAuthorizationDetails: sdk.details, approveAuthorization: sdk.approve, denyAuthorization: sdk.deny,
}, getSession: vi.fn() } } }));

describe('MCP consent provider boundaries', () => {
  beforeEach(() => {
    cleanup(); vi.restoreAllMocks(); sdk.approve.mockReset(); sdk.deny.mockReset();
    vi.spyOn(Route, 'useSearch').mockReturnValue({ authorization_id: 'request-123' });
    vi.spyOn(Route, 'useLoaderData').mockReturnValue({
      authorization_id: 'request-123', client: { id: 'client-1', name: 'Test assistant', uri: '', logo_uri: '' },
      user: { id: 'user-1', email: 'test@example.invalid' }, redirect_uri: 'https://client.invalid/callback', scope: 'openid email',
    });
  });
  it('approves the current authorization only and surfaces provider failure', async () => {
    sdk.approve.mockResolvedValue({ data: null, error: new Error('provider unavailable') });
    const Component = Route.options.component;
    if (typeof Component !== 'function') throw new Error('Consent component unavailable');
    render(<Component />);
    fireEvent.click(screen.getByRole('button', { name: 'تأیید اتصال' }));
    await waitFor(() => expect(sdk.approve).toHaveBeenCalledWith('request-123'));
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByRole('button', { name: 'تأیید اتصال' })).toBeEnabled();
    expect(sdk.deny).not.toHaveBeenCalled();
  });
  it('denies the current authorization only and surfaces provider failure', async () => {
    sdk.deny.mockResolvedValue({ data: null, error: new Error('provider unavailable') });
    const Component = Route.options.component;
    if (typeof Component !== 'function') throw new Error('Consent component unavailable');
    render(<Component />);
    fireEvent.click(screen.getByRole('button', { name: 'لغو اتصال' }));
    await waitFor(() => expect(sdk.deny).toHaveBeenCalledWith('request-123'));
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByRole('button', { name: 'لغو اتصال' })).toBeEnabled();
    expect(sdk.approve).not.toHaveBeenCalled();
  });
});