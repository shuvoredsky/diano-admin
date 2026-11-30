import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AppProviders } from '@/components/providers/app-providers';
import { SectionsManager } from '@/features/sections/components/sections-manager';
import { SectionFormModal } from '@/features/sections/components/section-form-modal';
import { SectionProductsModal } from '@/features/sections/components/section-products-modal';
import * as sectionsApi from '@/features/sections/api/sections.api';
import * as productsApi from '@/features/products/api/products.api';
import * as authPermissionsHook from '@/features/auth/hooks/use-auth-permissions';
import type { SectionItem } from '@/features/sections/types/sections.types';

const mockSectionsTree: SectionItem[] = [
  {
    id: 'sec-1',
    name: 'Eid Collection',
    slug: 'eid-collection',
    parentId: null,
    displayOrder: 1,
    isActive: true,
    productCount: 4,
    startsAt: '2026-03-01T00:00:00.000Z',
    endsAt: '2026-04-01T00:00:00.000Z',
    children: [
      {
        id: 'sec-1-child',
        name: 'Luxury Panjabi',
        slug: 'luxury-panjabi',
        parentId: 'sec-1',
        displayOrder: 1,
        isActive: true,
        productCount: 2,
      },
    ],
  },
  {
    id: 'sec-2',
    name: 'New Arrivals',
    slug: 'new-arrivals',
    parentId: null,
    displayOrder: 2,
    isActive: true,
    productCount: 6,
  },
];

describe('Part 4 — Storefront Sections Management', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders sections tree, enforces section:read-only permission gate, and triggers sibling reorder payload', async () => {
    vi.spyOn(sectionsApi, 'fetchAdminSections').mockResolvedValue(mockSectionsTree);
    const reorderSpy = vi.spyOn(sectionsApi, 'reorderSections').mockResolvedValue(undefined);

    // 1. Read-only user (section:read only)
    const permSpy = vi.spyOn(authPermissionsHook, 'useAuthPermissions').mockReturnValue({
      user: undefined,
      permissions: ['section:read'],
      roles: ['viewer'],
      isSuperAdmin: false,
      isLoading: false,
      isAuthenticated: true,
      hasPermission: (p) => p === 'section:read',
      hasAnyPermission: (ps) => ps.includes('section:read'),
      hasAllPermissions: (ps) => ps.every((p) => p === 'section:read'),
    });

    const { unmount } = render(
      <AppProviders>
        <SectionsManager />
      </AppProviders>
    );

    await waitFor(() => {
      expect(screen.getByText('Eid Collection')).toBeInTheDocument();
    });
    expect(screen.getByText('New Arrivals')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Section/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Delete Eid Collection/i)).not.toBeInTheDocument();
    unmount();

    // 2. Manager user (section:read + section:manage) -> triggers PATCH /reorder
    permSpy.mockReturnValue({
      user: undefined,
      permissions: ['section:read', 'section:manage'],
      roles: ['manager'],
      isSuperAdmin: false,
      isLoading: false,
      isAuthenticated: true,
      hasPermission: () => true,
      hasAnyPermission: () => true,
      hasAllPermissions: () => true,
    });

    render(
      <AppProviders>
        <SectionsManager />
      </AppProviders>
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Move Eid Collection down')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('Move Eid Collection down'));

    await waitFor(() => {
      expect(reorderSpy).toHaveBeenCalledWith([
        { id: 'sec-2', displayOrder: 1, parentId: null },
        { id: 'sec-1', displayOrder: 2, parentId: null },
      ]);
    });
  });

  it('validates Asia/Dhaka schedule (end > start), displays helper text, and disables self+descendants in parent dropdown', async () => {
    const createSpy = vi.spyOn(sectionsApi, 'createSection').mockResolvedValue(mockSectionsTree[0]!);

    const flatSections: SectionItem[] = [
      mockSectionsTree[0]!,
      mockSectionsTree[0]!.children![0]!,
      mockSectionsTree[1]!,
    ];

    render(
      <AppProviders>
        <SectionFormModal
          isOpen={true}
          onClose={vi.fn()}
          section={mockSectionsTree[0]!}
          allFlatSections={flatSections}
        />
      </AppProviders>
    );

    // Helper text check
    expect(screen.getByText('Order 1 appears first on storefront')).toBeInTheDocument();

    // Self & descendant disabled in parent dropdown
    const selfOption = screen.getByRole('option', { name: /Eid Collection \(Self \/ Descendant\)/i }) as HTMLOptionElement;
    const childOption = screen.getByRole('option', {
      name: /Eid Collection > Luxury Panjabi \(Self \/ Descendant\)/i,
    }) as HTMLOptionElement;
    const validOption = screen.getByRole('option', { name: 'New Arrivals' }) as HTMLOptionElement;
    expect(selfOption.disabled).toBe(true);
    expect(childOption.disabled).toBe(true);
    expect(validOption.disabled).toBe(false);

    // Set end before start -> validation error blocks submit
    fireEvent.change(screen.getByLabelText(/Schedule Start \(Asia\/Dhaka\)/i), {
      target: { value: '2026-05-10T12:00' },
    });
    fireEvent.change(screen.getByLabelText(/Schedule End \(Asia\/Dhaka\)/i), {
      target: { value: '2026-05-09T12:00' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(screen.getByText(/End time must be after start time/i)).toBeInTheDocument();
    });
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('assigns, reorders, and removes products inside SectionProductsModal', async () => {
    vi.spyOn(sectionsApi, 'fetchPublicSectionProducts').mockResolvedValue({
      items: [
        { id: 'prod-1', name: 'Silk Panjabi', slug: 'silk-panjabi', sortOrder: 0 },
      ],
      total: 1,
    });

    vi.spyOn(productsApi, 'fetchAdminProducts').mockResolvedValue({
      success: true,
      data: [
        {
          id: 'prod-2',
          name: 'Cotton Kurta',
          slug: 'cotton-kurta',
        },
      ],
    } as unknown as Awaited<ReturnType<typeof productsApi.fetchAdminProducts>>);

    const assignSpy = vi.spyOn(sectionsApi, 'assignSectionProducts').mockResolvedValue(undefined);
    const reorderProdSpy = vi.spyOn(sectionsApi, 'reorderSectionProducts').mockResolvedValue(undefined);
    const removeSpy = vi.spyOn(sectionsApi, 'removeSectionProduct').mockResolvedValue(undefined);

    render(
      <AppProviders>
        <SectionProductsModal section={mockSectionsTree[0]!} onClose={vi.fn()} />
      </AppProviders>
    );

    await waitFor(() => {
      expect(screen.getByText('Silk Panjabi')).toBeInTheDocument();
      expect(screen.getByText('Cotton Kurta')).toBeInTheDocument();
    });

    // Assign Cotton Kurta
    fireEvent.click(screen.getByRole('button', { name: /Assign/i }));
    await waitFor(() => {
      expect(assignSpy).toHaveBeenCalledWith('sec-1', {
        items: [{ productId: 'prod-2', sortOrder: 1 }],
      });
    });

    // Reorder Cotton Kurta up (moves to index 0)
    await waitFor(() => {
      expect(screen.getByLabelText('Move Cotton Kurta up')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByLabelText('Move Cotton Kurta up'));
    await waitFor(() => {
      expect(reorderProdSpy).toHaveBeenCalledWith('sec-1', {
        items: [
          { productId: 'prod-2', sortOrder: 0 },
          { productId: 'prod-1', sortOrder: 1 },
        ],
      });
    });

    // Remove Silk Panjabi via ConfirmDialog
    fireEvent.click(screen.getByLabelText('Remove Silk Panjabi from section'));
    await waitFor(() => {
      expect(screen.getByText(/Remove Product from Section/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /^Remove$/i }));
    await waitFor(() => {
      expect(removeSpy).toHaveBeenCalledWith('sec-1', 'prod-1');
    });
  });
});

