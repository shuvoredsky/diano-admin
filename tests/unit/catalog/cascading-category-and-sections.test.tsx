import { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AppProviders } from '@/components/providers/app-providers';
import { CascadingCategorySelector } from '@/features/products/components/form/cascading-category-selector';
import { ProductSectionsSelector } from '@/features/products/components/form/product-sections-selector';
import * as sectionsApi from '@/features/sections/api/sections.api';
import * as permissionsHook from '@/hooks/use-permissions';
import type { CategoryItem } from '@/features/categories';

const deepTree: CategoryItem[] = [
  {
    id: 'c1',
    name: 'Men',
    slug: 'men',
    parentId: null,
    depth: 1,
    isActive: true,
    isFeatured: false,
    sortOrder: 0,
    createdAt: '',
    updatedAt: '',
    children: [
      {
        id: 'c2',
        name: 'Clothing',
        slug: 'clothing',
        parentId: 'c1',
        depth: 2,
        isActive: true,
        isFeatured: false,
        sortOrder: 0,
        createdAt: '',
        updatedAt: '',
        children: [
          {
            id: 'c3',
            name: 'Panjabi',
            slug: 'panjabi',
            parentId: 'c2',
            depth: 3,
            isActive: true,
            isFeatured: false,
            sortOrder: 0,
            createdAt: '',
            updatedAt: '',
            children: [
              {
                id: 'c4',
                name: 'Cotton',
                slug: 'cotton',
                parentId: 'c3',
                depth: 4,
                isActive: true,
                isFeatured: false,
                sortOrder: 0,
                createdAt: '',
                updatedAt: '',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'c-women',
    name: 'Women',
    slug: 'women',
    parentId: null,
    depth: 1,
    isActive: true,
    isFeatured: false,
    sortOrder: 1,
    createdAt: '',
    updatedAt: '',
  },
];

function StatefulCascadingHarness({ initialCategoryId = '' }: { initialCategoryId?: string }) {
  const [state, setState] = useState({ categoryId: initialCategoryId, subcategoryId: '' });
  return (
    <div>
      <CascadingCategorySelector
        categories={deepTree}
        selectedCategoryId={state.categoryId}
        legacySubcategoryId={state.subcategoryId}
        onChange={setState}
      />
      <output data-testid="selected-cat-id">{state.categoryId}</output>
      <output data-testid="selected-subcat-id">{state.subcategoryId}</output>
    </div>
  );
}

describe('Part 3 — CascadingCategorySelector & ProductSectionsSelector', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('cascades through 4 levels, allows stopping at any level, shows breadcrumb, and clears children on parent change', () => {
    render(<StatefulCascadingHarness />);

    const level1 = screen.getByLabelText(/Category \(Level 1\)/i);
    fireEvent.change(level1, { target: { value: 'c1' } });
    expect(screen.getByTestId('selected-cat-id')).toHaveTextContent('c1');
    expect(screen.getByTestId('category-breadcrumb')).toHaveTextContent('Men');

    const level2 = screen.getByLabelText(/Subcategory — Level 2/i);
    fireEvent.change(level2, { target: { value: 'c2' } });
    expect(screen.getByTestId('selected-cat-id')).toHaveTextContent('c2');
    expect(screen.getByTestId('category-breadcrumb')).toHaveTextContent('Men > Clothing');

    const level3 = screen.getByLabelText(/Subcategory — Level 3/i);
    fireEvent.change(level3, { target: { value: 'c3' } });
    const level4 = screen.getByLabelText(/Subcategory — Level 4/i);
    fireEvent.change(level4, { target: { value: 'c4' } });

    expect(screen.getByTestId('selected-cat-id')).toHaveTextContent('c4');
    // Regression for BUG-S4-1: subcategoryId must stay empty when attaching categoryId to a deep node
    expect(screen.getByTestId('selected-subcat-id')).toHaveTextContent('');
    expect(screen.getByTestId('category-breadcrumb')).toHaveTextContent(
      'Men > Clothing > Panjabi > Cotton'
    );

    // Changing parent level 1 to Women clears levels 2, 3, 4
    fireEvent.change(level1, { target: { value: 'c-women' } });
    expect(screen.getByTestId('selected-cat-id')).toHaveTextContent('c-women');
    expect(screen.queryByLabelText(/Subcategory — Level 2/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('category-breadcrumb')).toHaveTextContent('Women');
  });

  it('preloads full category path in edit mode from a 4th-level categoryId', () => {
    render(<StatefulCascadingHarness initialCategoryId="c4" />);

    expect((screen.getByLabelText(/Category \(Level 1\)/i) as HTMLSelectElement).value).toBe('c1');
    expect((screen.getByLabelText(/Subcategory — Level 2/i) as HTMLSelectElement).value).toBe('c2');
    expect((screen.getByLabelText(/Subcategory — Level 3/i) as HTMLSelectElement).value).toBe('c3');
    expect((screen.getByLabelText(/Subcategory — Level 4/i) as HTMLSelectElement).value).toBe('c4');
    expect(screen.getByTestId('category-breadcrumb')).toHaveTextContent(
      'Men > Clothing > Panjabi > Cotton'
    );
  });

  it('renders searchable sections multi-select when user has section:read and toggles sectionIds', async () => {
    vi.spyOn(permissionsHook, 'usePermissions').mockReturnValue({
      user: undefined,
      permissions: ['section:read'],
      roles: ['editor'],
      isSuperAdmin: false,
      isLoading: false,
      isAuthenticated: true,
      hasPermission: (p) => p === 'section:read',
      hasAnyPermission: () => true,
      hasAllPermissions: () => true,
    });

    vi.spyOn(sectionsApi, 'fetchAdminSections').mockResolvedValue([
      {
        id: 'sec-1',
        name: 'Eid Special',
        slug: 'eid-special',
        displayOrder: 1,
        isActive: true,
        children: [
          {
            id: 'sec-2',
            name: 'Luxury Panjabi',
            slug: 'luxury-panjabi',
            parentId: 'sec-1',
            displayOrder: 1,
            isActive: true,
          },
        ],
      },
      {
        id: 'sec-3',
        name: 'New Arrivals',
        slug: 'new-arrivals',
        displayOrder: 2,
        isActive: true,
      },
    ]);

    const onChange = vi.fn();

    render(
      <AppProviders>
        <ProductSectionsSelector selectedIds={['sec-1']} onChange={onChange} />
      </AppProviders>
    );

    await waitFor(() => {
      expect(screen.getByText('Eid Special > Luxury Panjabi')).toBeInTheDocument();
    });

    // Search filters options
    fireEvent.change(screen.getByPlaceholderText(/Search storefront sections/i), {
      target: { value: 'Arrivals' },
    });
    expect(screen.getByText('New Arrivals')).toBeInTheDocument();
    expect(screen.queryByText('Eid Special > Luxury Panjabi')).not.toBeInTheDocument();

    // Selecting New Arrivals appends sec-3
    fireEvent.click(screen.getByText('New Arrivals'));
    expect(onChange).toHaveBeenCalledWith(['sec-1', 'sec-3']);
  });

  it('hides ProductSectionsSelector gracefully and skips API call when lacking section:read', () => {
    vi.spyOn(permissionsHook, 'usePermissions').mockReturnValue({
      user: undefined,
      permissions: ['product:create'],
      roles: ['staff'],
      isSuperAdmin: false,
      isLoading: false,
      isAuthenticated: true,
      hasPermission: () => false,
      hasAnyPermission: () => false,
      hasAllPermissions: () => false,
    });

    const fetchSpy = vi.spyOn(sectionsApi, 'fetchAdminSections');

    render(
      <AppProviders>
        <ProductSectionsSelector selectedIds={[]} onChange={vi.fn()} />
      </AppProviders>
    );

    expect(screen.queryByText(/Storefront Sections/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Search storefront sections/i)).not.toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
