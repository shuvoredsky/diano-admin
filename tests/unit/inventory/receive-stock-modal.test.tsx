import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AppProviders } from '@/components/providers/app-providers';
import { ReceiveStockModal } from '@/features/inventory/components/receive-stock-modal';
import { StockTable } from '@/features/inventory/components/stock-table';
import * as usePermissionsHook from '@/hooks/use-permissions';

const mockReceiveMutateAsync = vi.fn();

vi.mock('@/features/products', () => ({
  useAdminProductsQuery: vi.fn(() => ({
    data: {
      data: [
        {
          id: 'prod-1',
          name: 'Cotton Panjabi',
          variants: [
            {
              id: 'var-panjabi-30',
              name: 'Size 30',
              sku: 'SKU-985377',
              costPrice: '450',
            },
          ],
        },
      ],
    },
    isLoading: false,
  })),
}));

vi.mock('@/features/purchases', () => ({
  usePurchaseOrdersQuery: vi.fn(() => ({
    data: {
      data: [
        {
          id: 'po-1',
          warehouseId: 'wh-dhaka-1',
          warehouse: {
            id: 'wh-dhaka-1',
            name: 'Central Warehouse Dhaka',
            code: 'WH-DHK',
          },
        },
      ],
    },
    isLoading: false,
  })),
}));

vi.mock('@/features/inventory/hooks/use-inventory-queries', () => ({
  useInventoryListQuery: vi.fn(() => ({
    data: { data: [] },
    isLoading: false,
  })),
  useReceiveStockMutation: vi.fn(() => ({
    mutateAsync: mockReceiveMutateAsync,
    isPending: false,
  })),
  useAdjustStockMutation: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
  })),
  useMarkDamagedMutation: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
  })),
}));

describe('Inventory Receive Stock Modal & Empty State CTA (BUG-S6-3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(usePermissionsHook, 'usePermissions').mockReturnValue({
      permissions: ['inventory:read', 'inventory:manage'],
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

  it('shows Receive Initial Stock CTA when StockTable is empty', () => {
    const onReceive = vi.fn();
    render(
      <AppProviders>
        <StockTable
          data={[]}
          total={0}
          page={1}
          limit={20}
          isLoading={false}
          onPageChange={vi.fn()}
          onLimitChange={vi.fn()}
          onReceiveStock={onReceive}
        />
      </AppProviders>
    );

    const btn = screen.getByRole('button', { name: /receive initial stock/i });
    fireEvent.click(btn);
    expect(onReceive).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: /go to purchase orders/i })).toHaveAttribute(
      'href',
      '/admin/purchases'
    );
  });

  it('auto-selects warehouse, fills unit cost from variant, and submits receiveStock payload', async () => {
    const onClose = vi.fn();
    mockReceiveMutateAsync.mockResolvedValueOnce({});

    render(
      <AppProviders>
        <ReceiveStockModal isOpen={true} onClose={onClose} />
      </AppProviders>
    );

    const variantSelect = screen.getByLabelText(/product variant/i);
    fireEvent.change(variantSelect, { target: { value: 'var-panjabi-30' } });

    expect(screen.getByLabelText(/unit cost/i)).toHaveValue(450);

    const qtyInput = screen.getByLabelText(/quantity/i);
    fireEvent.change(qtyInput, { target: { value: '25' } });

    const submitBtn = screen.getByRole('button', { name: /^receive stock$/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockReceiveMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          variantId: 'var-panjabi-30',
          warehouseId: 'wh-dhaka-1',
          quantity: 25,
          unitCost: 450,
          referenceType: 'INITIAL_STOCK',
          reason: 'Initial opening stock receipt',
        })
      );
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});

