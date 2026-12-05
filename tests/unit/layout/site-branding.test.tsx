import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { AppProviders } from '@/components/providers/app-providers';
import { Sidebar } from '@/components/layout/sidebar';
import { api } from '@/lib/api/browser-client';
import * as usePermissionsHook from '@/hooks/use-permissions';

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe('Dynamic Sidebar Logo & Browser Favicon (BUG-S11-3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    document.head.querySelectorAll('link[rel="icon"]').forEach((el) => el.remove());

    vi.spyOn(usePermissionsHook, 'usePermissions').mockReturnValue({
      permissions: ['*'],
      isSuperAdmin: true,
      roles: ['super-admin'],
      user: { id: 'admin-1', email: 'admin@diano.com', name: 'Super Admin', roles: ['super-admin'] },
      hasPermission: () => true,
      hasAnyPermission: () => true,
      hasAllPermissions: () => true,
      isLoading: false,
      isAuthenticated: true,
    });
  });

  it('renders uploaded store logo and syncs browser favicon from /public/site-config', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      message: 'Public site config retrieved',
      timestamp: '2026-12-05T00:00:00.000Z',
      data: {
        storeName: 'DIANO Couture',
        logo: 'https://res.cloudinary.com/diano/image/upload/logo.png',
        favicon: 'https://res.cloudinary.com/diano/image/upload/favicon.png',
      },
    });

    render(
      <AppProviders>
        <Sidebar />
      </AppProviders>
    );

    const logoImg = await screen.findByAltText('DIANO Couture');
    expect(logoImg).toHaveAttribute('src', 'https://res.cloudinary.com/diano/image/upload/logo.png');
    expect(screen.getByText('DIANO Couture')).toBeInTheDocument();

    await waitFor(() => {
      const iconLink = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
      expect(iconLink?.href).toBe('https://res.cloudinary.com/diano/image/upload/favicon.png');
    });
  });

  it('falls back to monogram badge when no store logo is configured', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      message: 'Public site config retrieved',
      timestamp: '2026-12-05T00:00:00.000Z',
      data: {
        storeName: 'DIANO',
      },
    });

    render(
      <AppProviders>
        <Sidebar />
      </AppProviders>
    );

    expect(await screen.findByText('DIANO')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'DIANO' })).not.toBeInTheDocument();
  });
});

