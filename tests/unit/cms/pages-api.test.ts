import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api/browser-client';
import { listPages, listPageRevisions } from '@/features/cms/api/pages.api';
import { PAGE_TYPES, PAGE_STATUS_CONFIG } from '@/features/cms/constants/pages.constants';
import type { ApiSuccessResponse } from '@/types/api.types';
import type { PageEntity, PageRevisionEntity } from '@/features/cms/types/pages.types';

describe('CMS Pages API & Backend Schema Alignment (BUG-S11-1)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('uses only backend Prisma PageType and PageStatus enum values', () => {
    expect(PAGE_TYPES.map((t) => t.value)).toEqual(['POLICY', 'ABOUT', 'FAQ', 'CUSTOM']);
    expect(Object.keys(PAGE_STATUS_CONFIG)).toEqual(['DRAFT', 'PUBLISHED']);
  });

  it('listPages returns full ApiSuccessResponse envelope without double-unwrapping', async () => {
    const envelope: ApiSuccessResponse<PageEntity[]> = {
      success: true,
      statusCode: 200,
      message: 'Pages retrieved',
      timestamp: '2026-12-03T00:00:00.000Z',
      data: [
        {
          id: 'page-about',
          slug: 'about-us',
          type: 'ABOUT',
          title: 'About Us',
          content: [{ type: 'richText', html: '<p>DIANO story</p>' }],
          status: 'PUBLISHED',
          currentVersion: 1,
          createdAt: '2026-12-03T00:00:00.000Z',
          updatedAt: '2026-12-03T00:00:00.000Z',
        },
      ],
      meta: {
        pagination: {
          page: 1,
          limit: 20,
          totalItems: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      },
    };

    vi.spyOn(api, 'get').mockResolvedValueOnce(envelope);

    const result = await listPages({ page: 1, limit: 20 });
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.slug).toBe('about-us');
    expect(result.meta?.pagination?.totalItems).toBe(1);
  });

  it('listPageRevisions returns revisions array without double-unwrapping', async () => {
    const revisions: PageRevisionEntity[] = [
      {
        id: 'rev-1',
        pageId: 'page-about',
        version: 1,
        title: 'About Us',
        content: [{ type: 'richText', html: '<p>v1</p>' }],
        createdAt: '2026-12-03T00:00:00.000Z',
      },
    ];
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      message: 'Page revision history retrieved',
      timestamp: '2026-12-03T00:00:00.000Z',
      data: revisions,
    });

    const result = await listPageRevisions('page-about');
    expect(result).toHaveLength(1);
    expect(result[0]?.version).toBe(1);
  });
});
