'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Info,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { useAdminProductsQuery } from '@/features/products';
import {
  useAdminSectionProductsQuery,
  useAssignSectionProductsMutation,
  useRemoveSectionProductMutation,
  useReorderSectionProductsMutation,
} from '../hooks/use-sections-queries';
import type { SectionAssignedProduct, SectionItem } from '../types/sections.types';

export interface SectionProductsModalProps {
  section: SectionItem | null;
  onClose: () => void;
}

export function SectionProductsModal({ section, onClose }: SectionProductsModalProps) {
  const [productSearch, setProductSearch] = useState('');
  const [localProducts, setLocalProducts] = useState<SectionAssignedProduct[]>([]);
  const [removingProduct, setRemovingProduct] = useState<SectionAssignedProduct | null>(null);

  const sectionId = section?.id ?? '';
  const { data: fetchedData, isLoading: isLoadingAssigned, isError: isPublicFetchError } =
    useAdminSectionProductsQuery(section?.id, Boolean(section));

  const { data: catalogRes, isLoading: isLoadingCatalog } = useAdminProductsQuery({
    q: productSearch.trim() || undefined,
    limit: 15,
  });

  const assignMutation = useAssignSectionProductsMutation(sectionId);
  const removeMutation = useRemoveSectionProductMutation(sectionId);
  const reorderMutation = useReorderSectionProductsMutation(sectionId);

  useEffect(() => {
    if (!section) {
      setLocalProducts([]);
      setProductSearch('');
      return;
    }
    if (fetchedData?.items) {
      setLocalProducts(fetchedData.items);
    } else {
      setLocalProducts([]);
    }
  }, [section, fetchedData]);

  const assignedIdSet = useMemo(
    () => new Set(localProducts.map((p) => p.id)),
    [localProducts]
  );

  const availableCatalogProducts = useMemo(() => {
    const items = catalogRes?.data ?? [];
    return items.filter((p) => !assignedIdSet.has(p.id));
  }, [catalogRes, assignedIdSet]);

  if (!section) return null;

  const handleAssignProduct = async (prod: { id: string; name: string; slug: string }) => {
    const nextOrder = localProducts.length;
    await assignMutation.mutateAsync({
      items: [{ productId: prod.id, sortOrder: nextOrder }],
    });
    setLocalProducts((prev) => [
      ...prev,
      { id: prod.id, name: prod.name, slug: prod.slug, sortOrder: nextOrder },
    ]);
  };

  const handleMoveProduct = async (index: number, direction: 'up' | 'down') => {
    const swapIdx = direction === 'up' ? index - 1 : index + 1;
    if (swapIdx < 0 || swapIdx >= localProducts.length) return;

    const nextList = [...localProducts];
    const [moved] = nextList.splice(index, 1);
    if (!moved) return;
    nextList.splice(swapIdx, 0, moved);

    const normalized = nextList.map((item, idx) => ({ ...item, sortOrder: idx }));
    setLocalProducts(normalized);

    await reorderMutation.mutateAsync({
      items: normalized.map((item) => ({ productId: item.id, sortOrder: item.sortOrder })),
    });
  };

  const handleConfirmRemove = async () => {
    if (!removingProduct) return;
    await removeMutation.mutateAsync(removingProduct.id);
    setLocalProducts((prev) => prev.filter((p) => p.id !== removingProduct.id));
    setRemovingProduct(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xl space-y-5">
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              Section Products — {section.name}
            </h2>
            <p className="text-xs text-muted-foreground">
              Assign, remove, and reorder products displayed in this storefront section.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close section products modal"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {(!section.isActive || isPublicFetchError) && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-300">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Existing product listing is only available via the public endpoint for active,
              in-schedule sections (see BACKEND_GAPS.md). You can still assign, reorder, or remove
              products below.
            </span>
          </div>
        )}

        {/* Assign Products Picker */}
        <div className="space-y-2.5 rounded-xl border border-border bg-background/60 p-3.5">
          <label
            htmlFor="section-product-picker-search"
            className="block text-xs font-semibold text-foreground"
          >
            Add Products to Section
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <input
              id="section-product-picker-search"
              type="text"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Search catalog products by name or SKU..."
              className="h-8 w-full rounded-lg border border-border bg-card pl-8 pr-3 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {isLoadingCatalog ? (
            <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Searching products...</span>
            </div>
          ) : availableCatalogProducts.length === 0 ? (
            <p className="py-1.5 text-xs text-muted-foreground">
              No additional products found to assign.
            </p>
          ) : (
            <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
              {availableCatalogProducts.map((prod) => (
                <div
                  key={prod.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-card px-2.5 py-1.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground truncate">{prod.name}</p>
                    <p className="font-mono text-[10px] text-muted-foreground truncate">
                      /{prod.slug}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={assignMutation.isPending}
                    onClick={() => handleAssignProduct(prod)}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-primary-deep disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Assign</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Assigned Products List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground">
              Assigned Products ({localProducts.length})
            </span>
            <span className="text-[11px] text-muted-foreground">
              Use arrows to adjust storefront display order
            </span>
          </div>

          {isLoadingAssigned ? (
            <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading assigned products...</span>
            </div>
          ) : localProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
              <Package className="h-7 w-7 mb-1.5 opacity-60" />
              <span>No products currently listed in this section.</span>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              {localProducts.map((prod, idx) => (
                <div
                  key={prod.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted font-mono text-[11px] font-bold text-foreground">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="font-semibold text-foreground truncate">{prod.name}</p>
                        {prod.status && prod.status !== 'ACTIVE' && (
                          <span className="shrink-0 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                            {prod.status}
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[10px] text-muted-foreground truncate">
                        /{prod.slug}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0 || reorderMutation.isPending}
                      onClick={() => handleMoveProduct(idx, 'up')}
                      aria-label={`Move ${prod.name} up`}
                      className="p-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === localProducts.length - 1 || reorderMutation.isPending}
                      onClick={() => handleMoveProduct(idx, 'down')}
                      aria-label={`Move ${prod.name} down`}
                      className="p-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemovingProduct(prod)}
                      aria-label={`Remove ${prod.name} from section`}
                      className="p-1.5 rounded-lg border border-border text-destructive hover:bg-destructive/10 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-border/60 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-xl border border-border bg-background px-4 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
          >
            Done
          </button>
        </div>

        <ConfirmDialog
          open={Boolean(removingProduct)}
          onOpenChange={(open) => {
            if (!open) setRemovingProduct(null);
          }}
          title="Remove Product from Section"
          description={
            removingProduct
              ? `Remove "${removingProduct.name}" from "${section.name}"? The product itself will remain in your catalog.`
              : ''
          }
          confirmLabel="Remove"
          variant="destructive"
          isLoading={removeMutation.isPending}
          onConfirm={handleConfirmRemove}
        />
      </div>
    </div>
  );
}

