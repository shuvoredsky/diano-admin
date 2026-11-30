'use client';

import { useMemo, useState } from 'react';
import { Search, X, LayoutList } from 'lucide-react';
import { FormField } from '@/components/forms/form-field';
import { usePermissions } from '@/hooks/use-permissions';
import { PERMISSIONS } from '@/constants/permissions';
import { useAdminSectionsQuery, type SectionItem } from '@/features/sections';

export interface ProductSectionsSelectorProps {
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
}

interface FlatSectionOption {
  id: string;
  name: string;
  path: string;
  isActive: boolean;
}

function flattenSections(nodes: SectionItem[], prefix = ''): FlatSectionOption[] {
  const result: FlatSectionOption[] = [];
  for (const node of nodes) {
    const path = prefix ? `${prefix} > ${node.name}` : node.name;
    result.push({
      id: node.id,
      name: node.name,
      path,
      isActive: node.isActive,
    });
    if (Array.isArray(node.children) && node.children.length > 0) {
      result.push(...flattenSections(node.children, path));
    }
  }
  return result;
}

export function ProductSectionsSelector({
  selectedIds,
  onChange,
}: ProductSectionsSelectorProps) {
  const { hasPermission, isSuperAdmin } = usePermissions();
  const canReadSections = isSuperAdmin || hasPermission(PERMISSIONS.SECTION_READ);

  const [query, setQuery] = useState('');
  const { data: sectionsTree = [], isLoading } = useAdminSectionsQuery({
    enabled: canReadSections,
  });

  const flatSections = useMemo(() => flattenSections(sectionsTree), [sectionsTree]);

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return flatSections;
    return flatSections.filter(
      (s) => s.name.toLowerCase().includes(q) || s.path.toLowerCase().includes(q)
    );
  }, [flatSections, query]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedOptions = useMemo(
    () => flatSections.filter((s) => selectedSet.has(s.id)),
    [flatSections, selectedSet]
  );

  // Gracefully hide when user lacks section:read permission
  if (!canReadSections) {
    return null;
  }

  const toggleSection = (id: string) => {
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((existing) => existing !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <FormField
      label="Storefront Sections (Optional)"
      htmlFor="product-sections-search"
      description="Assign this product to one or more storefront merchandising sections."
    >
      <div className="space-y-2.5 rounded-xl border border-border bg-background p-3">
        {/* Selected Pills */}
        {selectedOptions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pb-1">
            {selectedOptions.map((sec) => (
              <span
                key={sec.id}
                className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
              >
                <span>{sec.path}</span>
                <button
                  type="button"
                  onClick={() => toggleSection(sec.id)}
                  aria-label={`Remove section ${sec.name}`}
                  className="rounded hover:bg-primary/20 p-0.5 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Search Input */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <input
            id="product-sections-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search storefront sections..."
            className="h-8 w-full rounded-lg border border-border bg-card pl-8 pr-3 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {/* Options List */}
        {isLoading ? (
          <p className="py-2 text-xs text-muted-foreground">Loading storefront sections...</p>
        ) : filteredSections.length === 0 ? (
          <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
            <LayoutList className="h-3.5 w-3.5" />
            <span>
              {flatSections.length === 0
                ? 'No storefront sections created yet.'
                : 'No sections match your search.'}
            </span>
          </div>
        ) : (
          <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
            {filteredSections.map((sec) => {
              const checked = selectedSet.has(sec.id);
              return (
                <label
                  key={sec.id}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-muted/60 cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSection(sec.id)}
                      className="h-3.5 w-3.5 rounded border-border text-primary focus:ring-primary"
                    />
                    <span className="truncate font-medium text-foreground">{sec.path}</span>
                  </span>
                  {!sec.isActive && (
                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      Inactive
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        )}
      </div>
    </FormField>
  );
}

