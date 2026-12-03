import { describe, expect, it } from 'vitest';
import { canAccessAdminRoute, resolveDefaultAdminRoute } from '@/lib/auth/default-route';
import { PERMISSIONS } from '@/constants/permissions';

describe('resolveDefaultAdminRoute & canAccessAdminRoute (BUG-S12-1)', () => {
  it('returns /admin for super-admin users', () => {
    expect(resolveDefaultAdminRoute([], true)).toBe('/admin');
  });

  it('returns /admin/products for a product-only staff member lacking dashboard permissions', () => {
    expect(resolveDefaultAdminRoute([PERMISSIONS.PRODUCT_READ, PERMISSIONS.PRODUCT_UPDATE], false)).toBe(
      '/admin/products'
    );
  });

  it('returns /admin/sections for a section-only staff member', () => {
    expect(resolveDefaultAdminRoute([PERMISSIONS.SECTION_READ], false)).toBe('/admin/sections');
  });

  it('returns /admin when user has order:read (dashboard allowed)', () => {
    expect(resolveDefaultAdminRoute([PERMISSIONS.ORDER_READ], false)).toBe('/admin');
  });

  it('rejects stale returnTo=/admin/staff for a product-only staff member', () => {
    expect(canAccessAdminRoute('/admin/staff', [PERMISSIONS.PRODUCT_READ], false)).toBe(false);
    expect(canAccessAdminRoute('/admin/products?page=2', [PERMISSIONS.PRODUCT_READ], false)).toBe(true);
    expect(canAccessAdminRoute('/admin/staff', [], true)).toBe(true);
  });
});

