import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AppProviders } from '@/components/providers/app-providers';
import InventoryAuditsPage from '@/app/(dashboard)/admin/inventory/audits/page';
import * as inventoryApi from '@/features/inventory/api/inventory.api';
import * as authPermissionsHook from '@/features/auth/hooks/use-auth-permissions';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/admin/inventory/audits',
}));

describe('Stock Audits Route (/admin/inventory/audits — BUG-S6-1)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authPermissionsHook, 'useAuthPermissions').mockReturnValue({
      user: undefined,
      permissions: ['inventory:read', 'inventory:audit', 'inventory:manage'],
      roles: ['admin'],
      isSuperAdmin: true,
      isLoading: false,
      isAuthenticated: true,
      hasPermission: () => true,
      hasAnyPermission: () => true,
      hasAllPermissions: () => true,
    });

    vi.spyOn(inventoryApi, 'fetchInventorySummary').mockResolvedValue({
      totalStockUnits: 0,
      availableUnits: 0,
      reservedUnits: 0,
      damagedUnits: 0,
      trackedVariantsCount: 0,
      grossStockValue: '0.00',
      damagedStockLoss: '0.00',
      netActiveValuation: '0.00',
    } as unknown as Awaited<ReturnType<typeof inventoryApi.fetchInventorySummary>>);

    vi.spyOn(inventoryApi, 'fetchInventoryList').mockResolvedValue({
      success: true,
      data: [],
    } as unknown as Awaited<ReturnType<typeof inventoryApi.fetchInventoryList>>);

    vi.spyOn(inventoryApi, 'fetchLowStockList').mockResolvedValue({
      success: true,
      data: [],
    } as unknown as Awaited<ReturnType<typeof inventoryApi.fetchLowStockList>>);

    vi.spyOn(inventoryApi, 'fetchStockMovements').mockResolvedValue({
      success: true,
      data: [],
    } as unknown as Awaited<ReturnType<typeof inventoryApi.fetchStockMovements>>);

    vi.spyOn(inventoryApi, 'fetchStockAudits').mockResolvedValue({
      success: true,
      data: [],
    } as unknown as Awaited<ReturnType<typeof inventoryApi.fetchStockAudits>>);
  });

  it('renders InventoryManager directly on the Physical Audits tab without 404', () => {
    render(
      <AppProviders>
        <InventoryAuditsPage />
      </AppProviders>
    );

    expect(screen.getByText(/Physical Audits/i)).toBeInTheDocument();
    const auditsTabBtn = screen.getByRole('button', { name: /Physical Audits/i });
    expect(auditsTabBtn.className).toMatch(/bg-mint|text-primary/);
  });
});

