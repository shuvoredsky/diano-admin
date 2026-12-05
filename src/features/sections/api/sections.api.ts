import { api } from '@/lib/api/browser-client';
import type {
  AssignSectionProductsPayload,
  CreateSectionPayload,
  ReorderSectionItemPayload,
  ReorderSectionProductsPayload,
  SectionAssignedProduct,
  SectionItem,
  UpdateSectionPayload,
} from '../types/sections.types';

/**
 * GET /admin/sections — Admin sections hierarchical tree with product counts
 */
export async function fetchAdminSections(signal?: AbortSignal): Promise<SectionItem[]> {
  const res = await api.get<SectionItem[]>('/admin/sections', { signal });
  return Array.isArray(res.data) ? res.data : [];
}

/**
 * GET /admin/sections/:id — Admin single section detail
 */
export async function fetchAdminSectionById(id: string, signal?: AbortSignal): Promise<SectionItem> {
  const res = await api.get<SectionItem>(`/admin/sections/${encodeURIComponent(id)}`, { signal });
  return res.data;
}

/**
 * POST /admin/sections — Create section
 */
export async function createSection(payload: CreateSectionPayload): Promise<SectionItem> {
  const res = await api.post<SectionItem>('/admin/sections', payload);
  return res.data;
}

/**
 * PATCH /admin/sections/:id — Update section
 */
export async function updateSection(id: string, payload: UpdateSectionPayload): Promise<SectionItem> {
  const res = await api.patch<SectionItem>(`/admin/sections/${encodeURIComponent(id)}`, payload);
  return res.data;
}

/**
 * DELETE /admin/sections/:id — Delete section (blocks if children exist)
 */
export async function deleteSection(id: string): Promise<void> {
  await api.delete(`/admin/sections/${encodeURIComponent(id)}`);
}

/**
 * PATCH /admin/sections/:id/toggle — Toggle section active state
 */
export async function toggleSectionActive(id: string): Promise<SectionItem> {
  const res = await api.patch<SectionItem>(`/admin/sections/${encodeURIComponent(id)}/toggle`);
  return res.data;
}

/**
 * PATCH /admin/sections/reorder — Reorder sections & optional parentId
 */
export async function reorderSections(items: ReorderSectionItemPayload[]): Promise<void> {
  await api.patch('/admin/sections/reorder', { items });
}

/**
 * POST /admin/sections/:id/products — Assign products to section
 */
export async function assignSectionProducts(
  sectionId: string,
  payload: AssignSectionProductsPayload
): Promise<void> {
  await api.post(`/admin/sections/${encodeURIComponent(sectionId)}/products`, payload);
}

/**
 * DELETE /admin/sections/:id/products/:productId — Remove product from section
 */
export async function removeSectionProduct(sectionId: string, productId: string): Promise<void> {
  await api.delete(
    `/admin/sections/${encodeURIComponent(sectionId)}/products/${encodeURIComponent(productId)}`
  );
}

/**
 * PUT /admin/sections/:id/products/reorder — Reorder products in section
 */
export async function reorderSectionProducts(
  sectionId: string,
  payload: ReorderSectionProductsPayload
): Promise<void> {
  await api.put(`/admin/sections/${encodeURIComponent(sectionId)}/products/reorder`, payload);
}

function mapAssignedProductsResponse(
  rawData: { items?: unknown[]; total?: number } | unknown[]
): { items: SectionAssignedProduct[]; total: number } {
  const rawItems: unknown[] = Array.isArray(rawData)
    ? rawData
    : Array.isArray(rawData?.items)
      ? rawData.items
      : [];

  const items: SectionAssignedProduct[] = rawItems
    .map((entry, idx) => {
      const record = entry as Record<string, unknown>;
      const nestedProduct = (record.product as Record<string, unknown> | undefined) ?? record;
      const images = Array.isArray(nestedProduct.images)
        ? (nestedProduct.images as Array<Record<string, unknown>>)
        : [];
      const variants = Array.isArray(nestedProduct.variants)
        ? (nestedProduct.variants as Array<Record<string, unknown>>)
        : [];

      const primaryImage =
        typeof record.primaryImage === 'string'
          ? record.primaryImage
          : images[0]?.url
            ? String(images[0].url)
            : null;
      const sku =
        typeof record.sku === 'string'
          ? record.sku
          : variants[0]?.sku
            ? String(variants[0].sku)
            : null;

      return {
        id: String(nestedProduct.id ?? record.productId ?? ''),
        name: String(nestedProduct.name ?? 'Untitled Product'),
        slug: String(nestedProduct.slug ?? ''),
        status: nestedProduct.status ? String(nestedProduct.status) : undefined,
        sortOrder: typeof record.sortOrder === 'number' ? record.sortOrder : idx,
        thumbnailUrl: primaryImage,
        sku,
      };
    })
    .filter((p) => Boolean(p.id));

  const total =
    !Array.isArray(rawData) && typeof rawData?.total === 'number'
      ? rawData.total
      : items.length;

  return { items, total };
}

/**
 * GET /admin/sections/:id/products — Fetch all assigned products (including DRAFT/ARCHIVED) for admin management
 */
export async function fetchAdminSectionProducts(
  sectionId: string,
  page = 1,
  limit = 50,
  signal?: AbortSignal
): Promise<{ items: SectionAssignedProduct[]; total: number }> {
  const res = await api.get<{ items?: unknown[]; total?: number } | unknown[]>(
    `/admin/sections/${encodeURIComponent(sectionId)}/products`,
    { params: { page, limit }, signal }
  );
  const mapped = mapAssignedProductsResponse(res.data);
  const totalFromMeta = res.meta?.pagination?.totalItems;
  return {
    items: mapped.items,
    total: typeof totalFromMeta === 'number' ? totalFromMeta : mapped.total,
  };
}

/**
 * GET /public/sections/:slug/products — Fetch assigned products for an active storefront section
 */
export async function fetchPublicSectionProducts(
  slug: string,
  page = 1,
  limit = 50,
  signal?: AbortSignal
): Promise<{ items: SectionAssignedProduct[]; total: number }> {
  const res = await api.get<{ items?: unknown[]; total?: number } | unknown[]>(
    `/public/sections/${encodeURIComponent(slug)}/products`,
    { params: { page, limit }, signal }
  );

  return mapAssignedProductsResponse(res.data);
}

