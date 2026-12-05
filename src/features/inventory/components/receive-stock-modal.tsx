'use client';

import { useEffect, useMemo, useState } from 'react';
import { PackagePlus, X, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAdminProductsQuery } from '@/features/products';
import { usePurchaseOrdersQuery } from '@/features/purchases';
import {
  useInventoryListQuery,
  useReceiveStockMutation,
} from '../hooks/use-inventory-queries';

export interface ReceiveStockModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function generateReferenceId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `INIT-${y}${m}${d}-${suffix}`;
}

export function ReceiveStockModal({ isOpen, onClose }: ReceiveStockModalProps) {
  const [variantId, setVariantId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [quantity, setQuantity] = useState('10');
  const [unitCost, setUnitCost] = useState('');
  const [referenceId, setReferenceId] = useState(() => generateReferenceId());
  const [reason, setReason] = useState('Initial opening stock receipt');
  const [formError, setFormError] = useState<string | null>(null);

  const receiveMutation = useReceiveStockMutation();
  const { data: productsData, isLoading: isLoadingProducts } = useAdminProductsQuery({
    limit: 100,
  });
  const { data: inventoryData } = useInventoryListQuery({ limit: 100 });
  const { data: poData } = usePurchaseOrdersQuery({ limit: 50 });

  const variantOptions = useMemo(() => {
    const products = productsData?.data || [];
    const options: Array<{ id: string; label: string; costPrice?: string }> = [];
    for (const prod of products) {
      for (const variant of prod.variants || []) {
        options.push({
          id: variant.id,
          label: `${prod.name} — ${variant.name} (${variant.sku})`,
          costPrice: variant.costPrice ? String(variant.costPrice) : undefined,
        });
      }
    }
    return options;
  }, [productsData]);

  const warehouseOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; code: string }>();
    for (const item of inventoryData?.data || []) {
      if (item.warehouseId && !map.has(item.warehouseId)) {
        map.set(item.warehouseId, {
          id: item.warehouseId,
          name: item.warehouse?.name || item.warehouseId,
          code: item.warehouse?.code || '',
        });
      }
    }
    for (const po of poData?.data || []) {
      if (po.warehouseId && !map.has(po.warehouseId)) {
        map.set(po.warehouseId, {
          id: po.warehouseId,
          name: po.warehouse?.name || po.warehouseId,
          code: po.warehouse?.code || '',
        });
      }
    }
    return Array.from(map.values());
  }, [inventoryData, poData]);

  useEffect(() => {
    if (isOpen && !warehouseId && warehouseOptions.length > 0) {
      setWarehouseId(warehouseOptions[0]!.id);
    }
  }, [isOpen, warehouseId, warehouseOptions]);

  if (!isOpen) return null;

  const handleVariantChange = (nextId: string) => {
    setVariantId(nextId);
    const matched = variantOptions.find((v) => v.id === nextId);
    if (matched?.costPrice && !unitCost) {
      setUnitCost(matched.costPrice);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!variantId.trim()) {
      setFormError('Please select a product variant');
      return;
    }
    if (!warehouseId.trim()) {
      setFormError('Please select or enter a warehouse');
      return;
    }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      setFormError('Quantity must be a whole number greater than 0');
      return;
    }
    if (reason.trim().length < 3) {
      setFormError('Reason must be at least 3 characters');
      return;
    }
    const cleanRef = referenceId.trim();
    if (!cleanRef) {
      setFormError('Reference ID is required');
      return;
    }
    const parsedCost = unitCost.trim() ? Number(unitCost) : undefined;
    if (parsedCost !== undefined && (isNaN(parsedCost) || parsedCost <= 0)) {
      setFormError('Unit cost must be a positive number');
      return;
    }

    try {
      await receiveMutation.mutateAsync({
        variantId: variantId.trim(),
        warehouseId: warehouseId.trim(),
        quantity: qty,
        reason: reason.trim(),
        referenceType: 'INITIAL_STOCK',
        referenceId: cleanRef,
        unitCost: parsedCost,
      });
      setVariantId('');
      setQuantity('10');
      setUnitCost('');
      setReferenceId(generateReferenceId());
      setReason('Initial opening stock receipt');
      onClose();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to receive stock');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint text-primary-deep dark:bg-mint/20 dark:text-primary">
              <PackagePlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Receive Stock</h2>
              <p className="text-xs text-muted-foreground">
                Add initial or inbound stock directly into a warehouse
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {formError && (
          <div className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="receive-variant" className="text-xs font-semibold">
              Product Variant <span className="text-destructive">*</span>
            </Label>
            <select
              id="receive-variant"
              value={variantId}
              onChange={(e) => handleVariantChange(e.target.value)}
              className="w-full h-9 rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
            >
              <option value="">
                {isLoadingProducts ? 'Loading product variants...' : 'Select product variant...'}
              </option>
              {variantOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="receive-warehouse" className="text-xs font-semibold">
              Warehouse <span className="text-destructive">*</span>
            </Label>
            {warehouseOptions.length > 0 ? (
              <select
                id="receive-warehouse"
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                className="w-full h-9 rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              >
                <option value="">Select warehouse...</option>
                {warehouseOptions.map((wh) => (
                  <option key={wh.id} value={wh.id}>
                    {wh.name} {wh.code ? `(${wh.code})` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                id="receive-warehouse"
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                placeholder="Enter Warehouse ID"
                className="h-9 text-xs font-mono"
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="receive-qty" className="text-xs font-semibold">
                Quantity <span className="text-destructive">*</span>
              </Label>
              <Input
                id="receive-qty"
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="receive-cost" className="text-xs font-semibold">
                Unit Cost (৳) (Optional)
              </Label>
              <Input
                id="receive-cost"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="e.g. 450"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="receive-ref" className="text-xs font-semibold">
                Reference ID <span className="text-destructive">*</span>
              </Label>
              <Input
                id="receive-ref"
                value={referenceId}
                onChange={(e) => setReferenceId(e.target.value)}
                className="h-9 text-xs font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="receive-reason" className="text-xs font-semibold">
                Reason <span className="text-destructive">*</span>
              </Label>
              <Input
                id="receive-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Initial opening stock receipt"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={receiveMutation.isPending}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={receiveMutation.isPending}
              className="gap-1.5 cursor-pointer"
            >
              <PackagePlus className="h-3.5 w-3.5" />
              {receiveMutation.isPending ? 'Receiving Stock...' : 'Receive Stock'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

