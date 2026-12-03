import { SIDEBAR_NAV_GROUPS } from '@/components/layout/nav-config';
import { ADMIN_ROUTES } from '@/constants/routes';

/**
 * Strips query string / hash and resolves the required permissions for a route
 * based on the canonical navigation map in `nav-config.ts`.
 * Prefers the longest matching prefix so `/admin/inventory/audits` matches before `/admin/inventory`.
 */
export function getRequiredPermissionsForRoute(pathname: string): string[] | null {
  const cleanPath = pathname.split(/[?#]/)[0] || '';
  let bestMatch: { href: string; permissions: string[] } | null = null;

  for (const group of SIDEBAR_NAV_GROUPS) {
    for (const item of group.items) {
      const isExact = item.href === cleanPath;
      const isPrefix = item.href !== ADMIN_ROUTES.ROOT && cleanPath.startsWith(`${item.href}/`);
      if (isExact || isPrefix) {
        if (!bestMatch || item.href.length > bestMatch.href.length) {
          bestMatch = { href: item.href, permissions: item.permissions || [] };
        }
      }
    }
  }

  return bestMatch ? bestMatch.permissions : null;
}

/**
 * Returns whether a user with the given permissions can access the target admin route.
 */
export function canAccessAdminRoute(
  pathname: string,
  permissions: readonly string[],
  isSuperAdmin: boolean
): boolean {
  if (isSuperAdmin || permissions.includes('*')) {
    return true;
  }

  const required = getRequiredPermissionsForRoute(pathname);
  if (!required || required.length === 0) {
    return true;
  }

  const permSet = new Set(permissions);
  return required.some((perm) => permSet.has(perm));
}

/**
 * Resolves the first admin route accessible to a staff user based on their permissions.
 * Prevents limited-role staff (e.g., product-only or CMS-only roles) from landing on
 * a dead-end 403 screen at `/admin` after login.
 */
export function resolveDefaultAdminRoute(
  permissions: readonly string[],
  isSuperAdmin: boolean
): string {
  if (isSuperAdmin) {
    return ADMIN_ROUTES.ROOT;
  }

  const permSet = new Set(permissions);
  if (permSet.has('*')) {
    return ADMIN_ROUTES.ROOT;
  }

  for (const group of SIDEBAR_NAV_GROUPS) {
    for (const item of group.items) {
      if (!item.permissions || item.permissions.length === 0) {
        return item.href;
      }
      if (item.permissions.some((perm) => permSet.has(perm))) {
        return item.href;
      }
    }
  }

  return ADMIN_ROUTES.ROOT;
}

