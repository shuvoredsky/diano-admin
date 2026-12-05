import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  assignSectionProducts,
  createSection,
  deleteSection,
  fetchAdminSectionById,
  fetchAdminSectionProducts,
  fetchAdminSections,
  fetchPublicSectionProducts,
  removeSectionProduct,
  reorderSectionProducts,
  reorderSections,
  toggleSectionActive,
  updateSection,
} from '../api/sections.api';
import type {
  AssignSectionProductsPayload,
  CreateSectionPayload,
  ReorderSectionItemPayload,
  ReorderSectionProductsPayload,
  UpdateSectionPayload,
} from '../types/sections.types';

export const sectionKeys = {
  all: ['sections'] as const,
  tree: () => [...sectionKeys.all, 'tree'] as const,
  detail: (id: string) => [...sectionKeys.all, 'detail', id] as const,
  products: (slug: string) => [...sectionKeys.all, 'products', slug] as const,
};

export function useAdminSectionsQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: sectionKeys.tree(),
    queryFn: ({ signal }) => fetchAdminSections(signal),
    enabled: options?.enabled ?? true,
    staleTime: 2 * 60 * 1000,
  });
}

export function useAdminSectionByIdQuery(id?: string) {
  return useQuery({
    queryKey: sectionKeys.detail(id || ''),
    queryFn: ({ signal }) => fetchAdminSectionById(id!, signal),
    enabled: Boolean(id),
  });
}

export function useAdminSectionProductsQuery(sectionId?: string, enabled = true) {
  return useQuery({
    queryKey: sectionKeys.products(sectionId || ''),
    queryFn: ({ signal }) => fetchAdminSectionProducts(sectionId!, 1, 50, signal),
    enabled: Boolean(sectionId) && enabled,
    retry: false,
  });
}

export function useSectionProductsQuery(slug?: string, enabled = true) {
  return useQuery({
    queryKey: sectionKeys.products(slug || ''),
    queryFn: ({ signal }) => fetchPublicSectionProducts(slug!, 1, 50, signal),
    enabled: Boolean(slug) && enabled,
    retry: false,
  });
}

export function useCreateSectionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSectionPayload) => createSection(payload),
    onSuccess: (created) => {
      toast.success(`Section "${created.name}" created`);
      queryClient.invalidateQueries({ queryKey: sectionKeys.all });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : 'Failed to create section');
    },
  });
}

export function useUpdateSectionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateSectionPayload }) =>
      updateSection(id, payload),
    onSuccess: (updated) => {
      toast.success(`Section "${updated.name}" updated`);
      queryClient.invalidateQueries({ queryKey: sectionKeys.all });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : 'Failed to update section');
    },
  });
}

export function useDeleteSectionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteSection(id),
    onSuccess: () => {
      toast.success('Section deleted');
      queryClient.invalidateQueries({ queryKey: sectionKeys.all });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : 'Failed to delete section');
    },
  });
}

export function useToggleSectionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => toggleSectionActive(id),
    onSuccess: (updated) => {
      toast.success(`Section "${updated.name}" is now ${updated.isActive ? 'Active' : 'Inactive'}`);
      queryClient.invalidateQueries({ queryKey: sectionKeys.all });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : 'Failed to toggle section status');
    },
  });
}

export function useReorderSectionsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: ReorderSectionItemPayload[]) => reorderSections(items),
    onSuccess: () => {
      toast.success('Sections display order updated');
      queryClient.invalidateQueries({ queryKey: sectionKeys.all });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : 'Failed to reorder sections');
    },
  });
}

export function useAssignSectionProductsMutation(sectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AssignSectionProductsPayload) =>
      assignSectionProducts(sectionId, payload),
    onSuccess: () => {
      toast.success('Products assigned to section');
      queryClient.invalidateQueries({ queryKey: sectionKeys.all });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : 'Failed to assign products');
    },
  });
}

export function useRemoveSectionProductMutation(sectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (productId: string) => removeSectionProduct(sectionId, productId),
    onSuccess: () => {
      toast.success('Product removed from section');
      queryClient.invalidateQueries({ queryKey: sectionKeys.all });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : 'Failed to remove product');
    },
  });
}

export function useReorderSectionProductsMutation(sectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ReorderSectionProductsPayload) =>
      reorderSectionProducts(sectionId, payload),
    onSuccess: () => {
      toast.success('Section product order saved');
      queryClient.invalidateQueries({ queryKey: sectionKeys.all });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : 'Failed to reorder section products');
    },
  });
}

