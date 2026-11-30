'use client';

import { useState, useMemo, useCallback } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Edit2,
  Folder,
  FolderOpen,
  Package,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Calendar,
} from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { DateText } from '@/components/shared/date-text';
import { PermissionGate } from '@/components/shared/permission-gate';
import { PERMISSIONS } from '@/constants/permissions';
import { cn } from '@/lib/utils/cn';
import type { SectionItem } from '../types/sections.types';

export interface SectionsTreeViewProps {
  sections: SectionItem[];
  onEdit: (section: SectionItem) => void;
  onAddSubSection: (parent: SectionItem) => void;
  onDelete: (section: SectionItem) => void;
  onToggleStatus: (section: SectionItem) => void;
  onManageProducts?: (section: SectionItem) => void;
  onReorderSibling?: (siblings: SectionItem[], index: number, direction: 'up' | 'down') => void;
}

export function SectionsTreeView({
  sections,
  onEdit,
  onAddSubSection,
  onDelete,
  onToggleStatus,
  onManageProducts,
  onReorderSibling,
}: SectionsTreeViewProps) {
  const allParentIds = useMemo(() => {
    const ids = new Set<string>();
    const walk = (nodes: SectionItem[]) => {
      for (const n of nodes) {
        if (n.children && n.children.length > 0) {
          ids.add(n.id);
          walk(n.children);
        }
      }
    };
    walk(sections);
    return ids;
  }, [sections]);

  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());

  const toggleCollapse = useCallback((id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const renderNode = (sec: SectionItem, siblings: SectionItem[], index: number, depth: number) => {
    const hasChildren = Boolean(sec.children && sec.children.length > 0);
    const isCollapsed = collapsedIds.has(sec.id);
    const productCount = sec.productCount ?? sec._count?.products ?? 0;

    return (
      <div key={sec.id} className="space-y-1.5">
        <div
          style={{ marginLeft: depth > 1 ? `${Math.min(depth - 1, 4) * 1.25}rem` : undefined }}
          className={cn(
            'flex flex-col gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/40 sm:flex-row sm:items-center sm:justify-between text-xs',
            depth > 1 && 'border-l-4 border-l-primary/40'
          )}
        >
          {/* Left info */}
          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleCollapse(sec.id)}
                aria-label={isCollapsed ? 'Expand section' : 'Collapse section'}
                className="p-1 rounded text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
              >
                {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
            ) : (
              <div className="w-6 shrink-0" />
            )}

            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              {hasChildren && !isCollapsed ? (
                <FolderOpen className="h-4 w-4 text-primary" />
              ) : (
                <Folder className="h-4 w-4" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-foreground truncate">{sec.name}</span>
                <span className="font-mono text-[10px] text-muted-foreground truncate">/{sec.slug}</span>
                <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                  Order #{sec.displayOrder}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                <span className="rounded bg-muted px-1.5 py-0.2 font-medium">Level {depth}</span>
                <span>•</span>
                <span>{productCount} products</span>
                {(sec.startsAt || sec.endsAt) && (
                  <>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {sec.startsAt ? <DateText date={sec.startsAt} format="datetime" /> : 'Now'}
                      <span>→</span>
                      {sec.endsAt ? <DateText date={sec.endsAt} format="datetime" /> : 'No end'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right actions */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
            <PermissionGate
              permission={PERMISSIONS.SECTION_MANAGE}
              fallback={<StatusBadge status={sec.isActive ? 'ACTIVE' : 'INACTIVE'} size="sm" />}
            >
              <button
                type="button"
                onClick={() => onToggleStatus(sec)}
                title="Toggle section active status"
                className="mr-1 cursor-pointer"
              >
                <StatusBadge status={sec.isActive ? 'ACTIVE' : 'INACTIVE'} size="sm" />
              </button>
            </PermissionGate>

            {onReorderSibling && (
              <PermissionGate permission={PERMISSIONS.SECTION_MANAGE}>
                <div className="flex items-center rounded-lg border border-border p-0.5">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => onReorderSibling(siblings, index, 'up')}
                    title="Move Up"
                    aria-label={`Move ${sec.name} up`}
                    className="p-1 rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={index === siblings.length - 1}
                    onClick={() => onReorderSibling(siblings, index, 'down')}
                    title="Move Down"
                    aria-label={`Move ${sec.name} down`}
                    className="p-1 rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                </div>
              </PermissionGate>
            )}

            {onManageProducts && (
              <PermissionGate permission={PERMISSIONS.SECTION_MANAGE}>
                <button
                  type="button"
                  onClick={() => onManageProducts(sec)}
                  title="Manage Assigned Products"
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground hover:border-primary/50 cursor-pointer"
                >
                  <Package className="h-3.5 w-3.5 text-primary" />
                  <span>Products</span>
                </button>
              </PermissionGate>
            )}

            <PermissionGate permission={PERMISSIONS.SECTION_MANAGE}>
              <button
                type="button"
                onClick={() => onAddSubSection(sec)}
                title="Add Sub-section"
                aria-label={`Add sub-section to ${sec.name}`}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2 py-1 text-xs font-semibold text-foreground hover:border-primary/50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-primary" />
                <span className="hidden md:inline">Sub</span>
              </button>
            </PermissionGate>

            <PermissionGate permission={PERMISSIONS.SECTION_MANAGE}>
              <button
                type="button"
                onClick={() => onEdit(sec)}
                title="Edit Section"
                aria-label={`Edit ${sec.name}`}
                className="p-1.5 rounded-lg border border-border text-muted-foreground hover:border-primary/50 hover:text-foreground cursor-pointer"
              >
                <Edit2 className="h-3.5 w-3.5" />
              </button>
            </PermissionGate>

            <PermissionGate permission={PERMISSIONS.SECTION_MANAGE}>
              <button
                type="button"
                onClick={() => onDelete(sec)}
                title="Delete Section"
                aria-label={`Delete ${sec.name}`}
                className="p-1.5 rounded-lg border border-border text-destructive hover:bg-destructive/10 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </PermissionGate>
          </div>
        </div>

        {hasChildren && !isCollapsed && (
          <div className="space-y-1.5">
            {sec.children!.map((child, idx) => renderNode(child, sec.children!, idx, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {allParentIds.size > 0 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            onClick={() => setCollapsedIds(new Set())}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" />
            <span>Expand All</span>
          </button>
          <button
            type="button"
            onClick={() => setCollapsedIds(new Set(allParentIds))}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <ChevronsDownUp className="h-3.5 w-3.5" />
            <span>Collapse All</span>
          </button>
        </div>
      )}

      <div className="space-y-2">
        {sections.map((root, idx) => renderNode(root, sections, idx, 1))}
      </div>
    </div>
  );
}

