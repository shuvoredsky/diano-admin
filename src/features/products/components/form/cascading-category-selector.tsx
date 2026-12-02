'use client';

import { useMemo } from 'react';
import { GitFork } from 'lucide-react';
import { FormField } from '@/components/forms/form-field';
import type { CategoryItem } from '@/features/categories';

export interface CascadingCategorySelectorProps {
  categories: CategoryItem[];
  selectedCategoryId: string;
  legacySubcategoryId?: string;
  error?: string;
  onChange: (selection: { categoryId: string; subcategoryId: string }) => void;
}

interface NormalizedTree {
  roots: CategoryItem[];
  byId: Map<string, CategoryItem>;
  childrenByParent: Map<string, CategoryItem[]>;
}

function normalizeCategoryTree(rawCategories: CategoryItem[]): NormalizedTree {
  const byId = new Map<string, CategoryItem>();
  const childrenByParent = new Map<string, CategoryItem[]>();

  const registerTreeNodes = (nodes: CategoryItem[], parentId: string | null) => {
    for (const node of nodes) {
      const effectiveParentId = node.parentId ?? parentId;
      const normalized: CategoryItem = { ...node, parentId: effectiveParentId };
      byId.set(node.id, normalized);

      if (effectiveParentId) {
        const list = childrenByParent.get(effectiveParentId) ?? [];
        if (!list.some((c) => c.id === node.id)) {
          list.push(normalized);
          childrenByParent.set(effectiveParentId, list);
        }
      }

      if (Array.isArray(node.children) && node.children.length > 0) {
        registerTreeNodes(node.children, node.id);
      }
    }
  };

  registerTreeNodes(rawCategories, null);

  // Also wire any flat parentId references that weren't nested in `.children`
  for (const node of byId.values()) {
    if (node.parentId && byId.has(node.parentId)) {
      const list = childrenByParent.get(node.parentId) ?? [];
      if (!list.some((c) => c.id === node.id)) {
        list.push(node);
        childrenByParent.set(node.parentId, list);
      }
    }
  }

  const roots = Array.from(byId.values()).filter(
    (node) => !node.parentId || !byId.has(node.parentId)
  );

  return { roots, byId, childrenByParent };
}

function buildAncestorChain(targetId: string, byId: Map<string, CategoryItem>): string[] {
  if (!targetId || !byId.has(targetId)) return [];
  const chain: string[] = [];
  const visited = new Set<string>();
  let curr: CategoryItem | undefined = byId.get(targetId);

  while (curr && !visited.has(curr.id)) {
    visited.add(curr.id);
    chain.unshift(curr.id);
    curr = curr.parentId ? byId.get(curr.parentId) : undefined;
  }
  return chain;
}

export function CascadingCategorySelector({
  categories,
  selectedCategoryId,
  legacySubcategoryId,
  error,
  onChange,
}: CascadingCategorySelectorProps) {
  const tree = useMemo(() => normalizeCategoryTree(categories), [categories]);

  // Preload full path from deepest selected ID (supports edit mode + legacy subcategoryId)
  const selectedChain = useMemo(() => {
    const catChain = buildAncestorChain(selectedCategoryId, tree.byId);
    const subChain = buildAncestorChain(legacySubcategoryId ?? '', tree.byId);
    return subChain.length > catChain.length ? subChain : catChain;
  }, [selectedCategoryId, legacySubcategoryId, tree]);

  // Build cascading dropdown levels dynamically for ANY depth
  const levels = useMemo(() => {
    const result: Array<{
      depth: number;
      options: CategoryItem[];
      selectedId: string;
      parentName?: string;
    }> = [];

    result.push({
      depth: 1,
      options: tree.roots,
      selectedId: selectedChain[0] ?? '',
    });

    for (let i = 0; i < selectedChain.length; i++) {
      const parentId = selectedChain[i]!;
      const children = tree.childrenByParent.get(parentId) ?? [];
      if (children.length === 0) break;

      result.push({
        depth: i + 2,
        options: children,
        selectedId: selectedChain[i + 1] ?? '',
        parentName: tree.byId.get(parentId)?.name,
      });
    }

    return result;
  }, [tree, selectedChain]);

  const breadcrumbNames = useMemo(
    () => selectedChain.map((id) => tree.byId.get(id)?.name).filter(Boolean) as string[],
    [selectedChain, tree]
  );

  const handleLevelChange = (levelIndex: number, newId: string) => {
    // Keep ancestors up to levelIndex, clear all deeper levels
    const nextChain = selectedChain.slice(0, levelIndex);
    if (newId) {
      nextChain.push(newId);
    }

    const deepestId = nextChain[nextChain.length - 1] ?? '';

    // Attach product directly to the deepest selected category node; never send an
    // ancestor or self as subcategoryId (backend requires subcategory to be a child of categoryId).
    onChange({
      categoryId: deepestId,
      subcategoryId: '',
    });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {levels.map((level, idx) => {
          const isRoot = level.depth === 1;
          const selectId = isRoot ? 'categoryId' : `category-level-${level.depth}`;
          const label = isRoot
            ? 'Category (Level 1)'
            : `Subcategory — Level ${level.depth} (Optional)`;

          return (
            <FormField
              key={`cat-level-${level.depth}`}
              label={label}
              htmlFor={selectId}
              required={isRoot}
              error={isRoot ? error : undefined}
            >
              <select
                id={selectId}
                aria-label={label}
                value={level.selectedId}
                onChange={(e) => handleLevelChange(idx, e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground transition-colors hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
              >
                <option value="">
                  {isRoot
                    ? 'Select Category'
                    : `Stop at ${level.parentName ?? 'parent'} (Optional)`}
                </option>
                {level.options.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </FormField>
          );
        })}
      </div>

      {breadcrumbNames.length > 0 && (
        <div
          data-testid="category-breadcrumb"
          className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-border/70 bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground"
        >
          <GitFork className="h-3.5 w-3.5 text-primary shrink-0" />
          <span>Selected Category Path:</span>
          <strong className="text-foreground">{breadcrumbNames.join(' > ')}</strong>
        </div>
      )}
    </div>
  );
}
