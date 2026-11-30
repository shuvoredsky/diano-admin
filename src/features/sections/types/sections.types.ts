export interface SectionItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  displayOrder: number;
  isActive: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  depth?: number;
  productCount?: number;
  _count?: {
    products: number;
    children: number;
  };
  children?: SectionItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateSectionPayload {
  name: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  displayOrder?: number;
  isActive?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

export interface UpdateSectionPayload {
  name?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  displayOrder?: number;
  isActive?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

export interface ReorderSectionItemPayload {
  id: string;
  displayOrder: number;
  parentId?: string | null;
}

export interface AssignSectionProductsPayload {
  productIds?: string[];
  items?: Array<{ productId: string; sortOrder?: number }>;
}

export interface ReorderSectionProductsPayload {
  items: Array<{ productId: string; sortOrder: number }>;
}

export interface SectionAssignedProduct {
  id: string;
  name: string;
  slug: string;
  status?: string;
  sortOrder: number;
  thumbnailUrl?: string | null;
  sku?: string | null;
}

