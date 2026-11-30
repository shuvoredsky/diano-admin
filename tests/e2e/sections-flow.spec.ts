import { expect, test } from '@playwright/test';
import { CORS_HEADERS, setupAuthMocks, SUPER_ADMIN_USER } from './fixtures/mock-api';

interface MockSection {
  id: string;
  name: string;
  slug: string;
  displayOrder: number;
  isActive: boolean;
  productCount: number;
  children: MockSection[];
}

test.describe('Storefront Sections E2E Flow', () => {
  test('create section -> assign product -> verify in sections list', async ({ page }) => {
    await setupAuthMocks(page, SUPER_ADMIN_USER);

    const sections: MockSection[] = [];
    const assignedBySection = new Map<string, Array<{ id: string; name: string; slug: string; sortOrder: number }>>();

    const mockProducts = [
      {
        id: 'prod-eid-1',
        name: 'Royal Silk Panjabi',
        slug: 'royal-silk-panjabi',
        status: 'ACTIVE',
        variants: [{ id: 'v1', sku: 'RSP-001', price: '3500' }],
        images: [],
      },
    ];

    // Mock admin sections tree + create
    await page.route('**/api/v1/admin/sections', async (route) => {
      const method = route.request().method();
      if (method === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: CORS_HEADERS });
        return;
      }
      if (method === 'GET') {
        await route.fulfill({
          status: 200,
          headers: CORS_HEADERS,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: sections }),
        });
        return;
      }
      if (method === 'POST') {
        const body = route.request().postDataJSON() as { name: string; displayOrder?: number; isActive?: boolean };
        const created: MockSection = {
          id: `sec-${sections.length + 1}`,
          name: body.name,
          slug: body.name.toLowerCase().replace(/\s+/g, '-'),
          displayOrder: body.displayOrder ?? 1,
          isActive: body.isActive ?? true,
          productCount: 0,
          children: [],
        };
        sections.push(created);
        assignedBySection.set(created.id, []);
        await route.fulfill({
          status: 201,
          headers: CORS_HEADERS,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: created }),
        });
        return;
      }
      await route.fallback();
    });

    // Mock assign products to section
    await page.route('**/api/v1/admin/sections/*/products', async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: CORS_HEADERS });
        return;
      }
      if (route.request().method() === 'POST') {
        const urlParts = route.request().url().split('/');
        const secId = urlParts[urlParts.length - 2]!;
        const body = route.request().postDataJSON() as {
          items?: Array<{ productId: string; sortOrder?: number }>;
        };
        const current = assignedBySection.get(secId) ?? [];
        for (const item of body.items ?? []) {
          const found = mockProducts.find((p) => p.id === item.productId);
          if (found && !current.some((c) => c.id === found.id)) {
            current.push({
              id: found.id,
              name: found.name,
              slug: found.slug,
              sortOrder: item.sortOrder ?? current.length,
            });
          }
        }
        assignedBySection.set(secId, current);
        const sec = sections.find((s) => s.id === secId);
        if (sec) sec.productCount = current.length;

        await route.fulfill({
          status: 200,
          headers: CORS_HEADERS,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: { assigned: current.length } }),
        });
        return;
      }
      await route.fallback();
    });

    // Mock public section products listing
    await page.route('**/api/v1/public/sections/*/products**', async (route) => {
      const match = route.request().url().match(/\/public\/sections\/([^/]+)\/products/);
      const slug = match?.[1] ?? '';
      const sec = sections.find((s) => s.slug === slug);
      const items = sec ? assignedBySection.get(sec.id) ?? [] : [];
      await route.fulfill({
        status: 200,
        headers: CORS_HEADERS,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { items, total: items.length } }),
      });
    });

    // Mock admin products search picker
    await page.route('**/api/v1/products/admin/all**', async (route) => {
      await route.fulfill({
        status: 200,
        headers: CORS_HEADERS,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: mockProducts,
          meta: { page: 1, limit: 15, total: 1, totalPages: 1 },
        }),
      });
    });

    // 1. Navigate to /admin/sections
    await page.goto('/admin/sections');
    await expect(page.getByRole('heading', { name: /Storefront Sections/i })).toBeVisible();

    // 2. Create a new section
    await page.getByRole('button', { name: /New Section/i }).click();
    await page.getByLabel(/Section Name/i).fill('Eid Featured');
    await expect(page.getByText('Order 1 appears first on storefront')).toBeVisible();
    await page.locator('form').getByRole('button', { name: /Create Section/i }).click();

    // Verify section appears in the list
    await expect(page.getByText('Eid Featured')).toBeVisible();
    await expect(page.getByText('Order #1')).toBeVisible();

    // 3. Assign a product to the section
    await page.getByRole('button', { name: /^Products$/i }).click();
    await expect(page.getByText('Royal Silk Panjabi')).toBeVisible();
    await page.getByRole('button', { name: /^Assign$/i }).click();

    // Verify product appears in Assigned Products (1)
    await expect(page.getByText('Assigned Products (1)')).toBeVisible();
    await page.getByRole('button', { name: /^Done$/i }).click();

    // 4. Verify updated product count in sections list
    await expect(page.getByText('1 products')).toBeVisible();
  });
});
