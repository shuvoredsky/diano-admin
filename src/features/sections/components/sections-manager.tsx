'use client';

import { useMemo, useState } from 'react';
import { LayoutList, Plus, Search } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { PermissionGate } from '@/components/shared/permission-gate';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { TableSkeleton } from '@/components/feedback/skeletons';
import { PERMISSIONS } from '@/constants/permissions';
import {
  useAdminSectionsQuery,
  useDeleteSectionMutation,
  useReorderSectionsMutation,
  useToggleSectionMutation,
} from '../hooks/use-sections-queries';
import type { SectionItem } from '../types/sections.types';
import { flattenSectionTree } from '../utils/section-utils';
import { SectionsTreeView } from './sections-tree-view';
import { SectionFormModal } from './section-form-modal';
import { SectionProductsModal } from './section-products-modal';

function filterSectionTree(nodes: SectionItem[], query: string): SectionItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;

  const matched: SectionItem[] = [];
  for (const node of nodes) {
    const childMatches = node.children ? filterSectionTree(node.children, q) : [];
    const selfMatches =
      node.name.toLowerCase().includes(q) || node.slug.toLowerCase().includes(q);
    if (selfMatches || childMatches.length > 0) {
      matched.push({
        ...node,
        children: childMatches.length > 0 ? childMatches : node.children,
      });
    }
  }
  return matched;
}

export function SectionsManager() {
  const [search, setSearch] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<SectionItem | null>(null);
  const [parentSection, setParentSection] = useState<SectionItem | null>(null);
  const [deletingSection, setDeletingSection] = useState<SectionItem | null>(null);
  const [productsSection, setProductsSection] = useState<SectionItem | null>(null);

  const { data: sectionsTree = [], isLoading, isError, error, refetch } = useAdminSectionsQuery();
  const toggleMutation = useToggleSectionMutation();
  const deleteMutation = useDeleteSectionMutation();
  const reorderMutation = useReorderSectionsMutation();

  const flatSections = useMemo(() => flattenSectionTree(sectionsTree), [sectionsTree]);
  const filteredTree = useMemo(
    () => filterSectionTree(sectionsTree, search),
    [sectionsTree, search]
  );

  const handleCreateRoot = () => {
    setEditingSection(null);
    setParentSection(null);
    setIsFormOpen(true);
  };

  const handleEdit = (section: SectionItem) => {
    setEditingSection(section);
    setParentSection(null);
    setIsFormOpen(true);
  };

  const handleAddSub = (parent: SectionItem) => {
    setEditingSection(null);
    setParentSection(parent);
    setIsFormOpen(true);
  };

  const handleReorderSibling = (
    siblings: SectionItem[],
    index: number,
    direction: 'up' | 'down'
  ) => {
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= siblings.length) return;

    const reordered = [...siblings];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(swapIndex, 0, moved);

    const payload = reordered.map((item, idx) => ({
      id: item.id,
      displayOrder: idx + 1,
      parentId: item.parentId ?? null,
    }));

    reorderMutation.mutate(payload);
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title="Storefront Sections"
          description="Organize curated homepage & campaign sections with display ordering and Asia/Dhaka schedules."
          className="mb-0"
        />

        <PermissionGate permission={PERMISSIONS.SECTION_MANAGE}>
          <button
            type="button"
            onClick={handleCreateRoot}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-primary hover:bg-primary-deep text-white text-xs font-semibold shadow-2xs transition-colors shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>New Section</span>
          </button>
        </PermissionGate>
      </div>

      {/* Search & Info Bar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between bg-card border border-border rounded-2xl p-2.5 shadow-2xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sections by name or slug..."
            className="w-full h-9 rounded-xl border border-border bg-background pl-9 pr-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="text-xs text-muted-foreground font-medium px-2">
          Total Sections: <span className="font-bold text-foreground">{flatSections.length}</span>
        </div>
      </div>

      {/* Main Content */}
      {isLoading ? (
        <TableSkeleton rows={5} columns={4} />
      ) : isError ? (
        <ErrorState
          title="Failed to load storefront sections"
          message={error instanceof Error ? error.message : 'An unexpected error occurred'}
          onRetry={() => refetch()}
        />
      ) : filteredTree.length === 0 ? (
        <EmptyState
          title="No storefront sections found"
          description={
            search
              ? 'No sections match your search query.'
              : 'Create your first storefront section to curate featured products.'
          }
          icon={<LayoutList className="h-10 w-10 text-muted-foreground/60" />}
          action={
            !search ? (
              <PermissionGate permission={PERMISSIONS.SECTION_MANAGE}>
                <button
                  type="button"
                  onClick={handleCreateRoot}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-primary text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create Section</span>
                </button>
              </PermissionGate>
            ) : undefined
          }
        />
      ) : (
        <SectionsTreeView
          sections={filteredTree}
          onEdit={handleEdit}
          onAddSubSection={handleAddSub}
          onDelete={(sec) => setDeletingSection(sec)}
          onToggleStatus={(sec) => toggleMutation.mutate(sec.id)}
          onManageProducts={(sec) => setProductsSection(sec)}
          onReorderSibling={handleReorderSibling}
        />
      )}

      {/* Create / Edit Modal */}
      <SectionFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        section={editingSection}
        parentSection={parentSection}
        allFlatSections={flatSections}
      />

      {/* Section Products Assignment Modal */}
      <SectionProductsModal
        section={productsSection}
        onClose={() => setProductsSection(null)}
      />

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(deletingSection)}
        onOpenChange={(open) => {
          if (!open) setDeletingSection(null);
        }}
        title="Delete Storefront Section"
        description={
          deletingSection
            ? `Are you sure you want to delete "${deletingSection.name}"? Deleting a section does not delete its assigned products.`
            : ''
        }
        confirmLabel="Delete Section"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={async () => {
          if (deletingSection) {
            await deleteMutation.mutateAsync(deletingSection.id);
            setDeletingSection(null);
          }
        }}
      />
    </div>
  );
}
