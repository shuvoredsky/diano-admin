import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AppProviders } from '@/components/providers/app-providers';
import { PurchaseOrderFormModal } from '@/features/purchases/components/purchase-order-form-modal';
import * as suppliersApi from '@/features/suppliers/api/suppliers.api';
import * as productsApi from '@/features/products/api/products.api';
import * as purchasesApi from '@/features/purchases/api/purchases.api';

describe('PurchaseOrderFormModal — Product/Variant Picker (BUG-S6-2)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();

    vi.spyOn(suppliersApi, 'fetchSuppliers').mockResolvedValue({
      success: true,
      data: [
        {
          id: 'sup-1',
          name: 'Dhaka Fabrics Ltd',
          code: 'SUP-001',
          isActive: true,
        },
      ],
    } as unknown as Awaited<ReturnType<typeof suppliersApi.fetchSuppliers>>);

    vi.spyOn(productsApi, 'fetchAdminProducts').mockResolvedValue({
      success: true,
      data: [
        {
          id: 'prod-1',
          name: 'Cotton Panjabi',
          slug: 'cotton-panjabi',
          variants: [
            {
              id: 'var-pj-001',
              name: 'Medium - Royal Blue',
              sku: 'DIANO-PJ-001',
              price: '1850.00',
              costPrice: '1100.00',
              isActive: true,
            },
          ],
        },
      ],
    } as unknown as Awaited<ReturnType<typeof productsApi.fetchAdminProducts>>);
  });

  it('loads catalog variants into dropdown, auto-fills unitCost, and creates draft PO cleanly', async () => {
    const createPoSpy = vi.spyOn(purchasesApi, 'createPurchaseOrder').mockResolvedValue({
      id: 'po-1',
      poNumber: 'PO-2026-001',
      status: 'DRAFT',
    } as unknown as Awaited<ReturnType<typeof purchasesApi.createPurchaseOrder>>);

    const onClose = vi.fn();

    render(
      <AppProviders>
        <PurchaseOrderFormModal isOpen={true} onClose={onClose} />
      </AppProviders>
    );

    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Cotton Panjabi — Medium - Royal Blue \(DIANO-PJ-001\)/i })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Supplier/i), { target: { value: 'sup-1' } });
    fireEvent.change(screen.getByLabelText(/Product Variant 1/i), { target: { value: 'var-pj-001' } });

    fireEvent.click(screen.getByRole('button', { name: /Create Draft PO/i }));

    await waitFor(() => {
      expect(createPoSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          supplierId: 'sup-1',
          items: [
            {
              variantId: 'var-pj-001',
              orderedQuantity: 10,
              unitCost: 1100,
            },
          ],
        })
      );
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows visible validation error when submitting without selecting a variant', async () => {
    render(
      <AppProviders>
        <PurchaseOrderFormModal isOpen={true} onClose={vi.fn()} />
      </AppProviders>
    );

    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Dhaka Fabrics Ltd/i })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Supplier/i), { target: { value: 'sup-1' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Draft PO/i }));

    await waitFor(() => {
      expect(screen.getByText(/Please select a product variant for every PO line item/i)).toBeInTheDocument();
    });
  });
});

