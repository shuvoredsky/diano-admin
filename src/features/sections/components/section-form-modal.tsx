'use client';

import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, Loader2, AlertCircle } from 'lucide-react';
import { mapBackendValidationErrors } from '@/lib/crud';
import { FormField } from '@/components/forms/form-field';
import { useCreateSectionMutation, useUpdateSectionMutation } from '../hooks/use-sections-queries';
import type { SectionItem } from '../types/sections.types';
import {
  fromDhakaDateTimeLocal,
  getSectionDescendantIds,
  getSectionPath,
  toDhakaDateTimeLocal,
} from '../utils/section-utils';

const sectionFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Section name must be at least 2 characters').max(100),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be alphanumeric with hyphens')
      .max(120)
      .optional()
      .or(z.literal('')),
    description: z.string().trim().max(1000).optional().or(z.literal('')),
    imageUrl: z
      .string()
      .trim()
      .url('Must be a valid URL (https://...)')
      .optional()
      .or(z.literal('')),
    parentId: z.string().nullable().optional(),
    displayOrder: z.number().int().min(0, 'Display order must be 0 or greater'),
    isActive: z.boolean(),
    startsAt: z.string().optional().or(z.literal('')),
    endsAt: z.string().optional().or(z.literal('')),
  })
  .refine(
    (data) => {
      if (data.startsAt && data.endsAt) {
        const startIso = fromDhakaDateTimeLocal(data.startsAt);
        const endIso = fromDhakaDateTimeLocal(data.endsAt);
        if (startIso && endIso) {
          return new Date(endIso).getTime() > new Date(startIso).getTime();
        }
      }
      return true;
    },
    {
      message: 'End time must be after start time (Asia/Dhaka)',
      path: ['endsAt'],
    }
  );

type SectionFormValues = z.infer<typeof sectionFormSchema>;

export interface SectionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  section?: SectionItem | null;
  parentSection?: SectionItem | null;
  allFlatSections: SectionItem[];
}

export function SectionFormModal({
  isOpen,
  onClose,
  section,
  parentSection,
  allFlatSections,
}: SectionFormModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const createMutation = useCreateSectionMutation();
  const updateMutation = useUpdateSectionMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<SectionFormValues>({
    resolver: zodResolver(sectionFormSchema),
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      imageUrl: '',
      parentId: null,
      displayOrder: 1,
      isActive: true,
      startsAt: '',
      endsAt: '',
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    setServerError(null);
    if (section) {
      reset({
        name: section.name,
        slug: section.slug,
        description: section.description ?? '',
        imageUrl: section.imageUrl ?? '',
        parentId: section.parentId ?? null,
        displayOrder: section.displayOrder ?? 0,
        isActive: section.isActive,
        startsAt: toDhakaDateTimeLocal(section.startsAt),
        endsAt: toDhakaDateTimeLocal(section.endsAt),
      });
    } else {
      reset({
        name: '',
        slug: '',
        description: '',
        imageUrl: '',
        parentId: parentSection?.id ?? null,
        displayOrder: 1,
        isActive: true,
        startsAt: '',
        endsAt: '',
      });
    }
  }, [isOpen, section, parentSection, reset]);

  const parentOptions = useMemo(() => {
    const disabledIds = new Set<string>();
    if (section) {
      disabledIds.add(section.id);
      for (const d of getSectionDescendantIds(section.id, allFlatSections)) {
        disabledIds.add(d);
      }
    }
    return allFlatSections
      .map((s) => ({
        id: s.id,
        path: getSectionPath(s.id, allFlatSections) || s.name,
        disabled: disabledIds.has(s.id),
      }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }, [section, allFlatSections]);

  if (!isOpen) return null;

  const onSubmit = async (values: SectionFormValues) => {
    setServerError(null);
    try {
      const payload = {
        name: values.name.trim(),
        slug: values.slug?.trim() || undefined,
        description: values.description?.trim() ? values.description.trim() : null,
        imageUrl: values.imageUrl?.trim() ? values.imageUrl.trim() : null,
        parentId: values.parentId || null,
        displayOrder: values.displayOrder,
        isActive: values.isActive,
        startsAt: fromDhakaDateTimeLocal(values.startsAt),
        endsAt: fromDhakaDateTimeLocal(values.endsAt),
      };

      if (section) {
        await updateMutation.mutateAsync({ id: section.id, payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      onClose();
    } catch (err: unknown) {
      const msg = mapBackendValidationErrors(err, setError);
      setServerError(msg);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <h2 className="text-base sm:text-lg font-bold text-foreground">
            {section
              ? `Edit Section: ${section.name}`
              : parentSection
                ? `Add Sub-section under "${parentSection.name}"`
                : 'New Storefront Section'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {serverError && (
          <div className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Section Name" htmlFor="sec-name" required error={errors.name?.message}>
              <input
                id="sec-name"
                type="text"
                {...register('name')}
                placeholder="e.g. Eid Collection, Best Sellers"
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </FormField>

            <FormField label="Slug (Optional)" htmlFor="sec-slug" error={errors.slug?.message}>
              <input
                id="sec-slug"
                type="text"
                {...register('slug')}
                placeholder="auto-generated if empty"
                className="h-9 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Parent Section" htmlFor="sec-parent">
              <select
                id="sec-parent"
                {...register('parentId')}
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
              >
                <option value="">None (Root Section)</option>
                {parentOptions.map((opt) => (
                  <option key={opt.id} value={opt.id} disabled={opt.disabled}>
                    {opt.path} {opt.disabled ? '(Self / Descendant)' : ''}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              label="Display Order"
              htmlFor="sec-order"
              description="Order 1 appears first on storefront"
              error={errors.displayOrder?.message}
            >
              <input
                id="sec-order"
                type="number"
                min={0}
                {...register('displayOrder', { valueAsNumber: true })}
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField
              label="Schedule Start (Asia/Dhaka)"
              htmlFor="sec-starts"
              error={errors.startsAt?.message}
            >
              <input
                id="sec-starts"
                type="datetime-local"
                {...register('startsAt')}
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </FormField>

            <FormField
              label="Schedule End (Asia/Dhaka)"
              htmlFor="sec-ends"
              error={errors.endsAt?.message}
            >
              <input
                id="sec-ends"
                type="datetime-local"
                {...register('endsAt')}
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </FormField>
          </div>

          <FormField label="Banner Image URL (Optional)" htmlFor="sec-img" error={errors.imageUrl?.message}>
            <input
              id="sec-img"
              type="url"
              {...register('imageUrl')}
              placeholder="https://res.cloudinary.com/..."
              className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </FormField>

          <FormField label="Description" htmlFor="sec-desc" error={errors.description?.message}>
            <textarea
              id="sec-desc"
              rows={2}
              {...register('description')}
              placeholder="Short merchandising note for this storefront section..."
              className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </FormField>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
            <input
              type="checkbox"
              {...register('isActive')}
              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
            />
            <span>Active on Storefront</span>
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border/60 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="h-9 rounded-xl border border-border bg-background px-4 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 h-9 rounded-xl bg-primary px-5 text-xs font-semibold text-white hover:bg-primary-deep disabled:opacity-50 cursor-pointer"
            >
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{section ? 'Save Changes' : 'Create Section'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

