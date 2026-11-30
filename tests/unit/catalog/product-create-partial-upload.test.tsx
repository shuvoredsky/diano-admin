import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AppProviders } from '@/components/providers/app-providers';
import { ProductForm } from '@/features/products/components/form/product-form';
import * as productsApi from '@/features/products/api/products.api';
import * as categoriesApi from '@/features/categories/api/categories.api';
import * as authPermissionsHook from '@/features/auth/hooks/use-auth-permissions';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => '/admin/products/new',
}));

describe('ProductForm Create Mode — Partial Image Upload Failure Handling', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    pushMock.mockReset();

    vi.spyOn(authPermissionsHook, 'useAuthPermissions').mockReturnValue({
      user: undefined,
      permissions: ['product:create', 'product:update', 'category:read', 'section:read'],
      roles: ['admin'],
      isSuperAdmin: true,
      isLoading: false,
      isAuthenticated: true,
      hasPermission: () => true,
      hasAnyPermission: () => true,
      hasAllPermissions: () => true,
    });

    vi.spyOn(categoriesApi, 'fetchAdminCategories').mockResolvedValue([
      {
        id: 'cat-men',
        name: 'Men',
        slug: 'men',
        depth: 1,
        isActive: true,
        isFeatured: false,
        sortOrder: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);

    vi.spyOn(productsApi, 'fetchAdminProductFormOptions').mockResolvedValue({
      inventoryTypes: ['READY_STOCK'],
      discountTypes: ['NONE', 'PERCENTAGE', 'FIXED'],
      statuses: ['DRAFT', 'ACTIVE', 'ARCHIVED'],
    } as unknown as Awaited<ReturnType<typeof productsApi.fetchAdminProductFormOptions>>);
  });

  it('keeps created product, shows retry UI when thumbnail upload fails, and does not create a duplicate product on retry', async () => {
    const createSpy = vi.spyOn(productsApi, 'createProduct').mockResolvedValue({
      id: 'prod-created-99',
      name: 'Cotton Panjabi',
      slug: 'cotton-panjabi',
      description: 'Premium cotton panjabi with embroidery.',
      categoryId: 'cat-men',
      status: 'DRAFT',
      inventoryType: 'READY_STOCK',
      freeShipping: false,
      specialOffer: false,
      isFeatured: false,
      tags: [],
      images: [],
      variants: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as unknown as Awaited<ReturnType<typeof productsApi.createProduct>>);

    const uploadThumbSpy = vi
      .spyOn(productsApi, 'uploadProductThumbnail')
      .mockRejectedValueOnce(new Error('Network timeout'))
      .mockResolvedValueOnce({
        id: 'img-1',
        url: '/uploads/products/thumb.png',
        slot: 'THUMBNAIL',
        isPrimary: true,
        sortOrder: 0,
      } as unknown as Awaited<ReturnType<typeof productsApi.uploadProductThumbnail>>);

    render(
      <AppProviders>
        <ProductForm isCreateMode={true} />
      </AppProviders>
    );

    // Fill Basic Info
    fireEvent.change(screen.getByPlaceholderText('e.g. Classic Embroidered Cotton Panjabi'), {
      target: { value: 'Cotton Panjabi' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Describe your product thoroughly/i), {
      target: { value: 'Premium cotton panjabi with embroidery.' },
    });

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Men' })).toBeInTheDocument();
    });
    const catSelect = screen.getByRole('option', { name: 'Men' }).closest('select')!;
    fireEvent.change(catSelect, { target: { value: 'cat-men' } });

    // Fill Pricing MRP
    fireEvent.click(screen.getByRole('button', { name: /Pricing & Discounts/i }));
    const mrpInput = screen.getByPlaceholderText('e.g. 2450.00');
    fireEvent.change(mrpInput, { target: { value: '2500' } });

    // Attach pending thumbnail in Media Slots
    fireEvent.click(screen.getByRole('button', { name: /Media Slots/i }));
    const file = new File(['fake-png'], 'thumb.png', { type: 'image/png' });
    const fileInputs = document.querySelectorAll('input[type="file"]');
    expect(fileInputs.length).toBeGreaterThan(0);
    fireEvent.change(fileInputs[0]!, { target: { files: [file] } });

    // Submit form -> product created, thumbnail upload fails
    fireEvent.click(screen.getByRole('button', { name: /Create Product/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Product was created, but 1 image upload\(s\) failed/i);
    });

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(uploadThumbSpy).toHaveBeenCalledTimes(1);
    expect(pushMock).not.toHaveBeenCalled();

    // Retry upload -> should NOT call createProduct again, should succeed and navigate
    fireEvent.click(screen.getByRole('button', { name: /Retry Image Upload/i }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/admin/products');
    });

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(uploadThumbSpy).toHaveBeenCalledTimes(2);
    expect(uploadThumbSpy).toHaveBeenLastCalledWith('prod-created-99', file);
  });
});
