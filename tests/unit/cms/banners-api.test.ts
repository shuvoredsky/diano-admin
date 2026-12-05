import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api/browser-client';
import { listBanners, uploadBannerImage } from '@/features/cms/api/banners.api';
import type { ApiSuccessResponse } from '@/types/api.types';
import type { BannerEntity } from '@/features/cms/types/banners.types';

describe('CMS Banners API (BUG-S11-2)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('listBanners returns full ApiSuccessResponse envelope without double-unwrapping', async () => {
    const envelope: ApiSuccessResponse<BannerEntity[]> = {
      success: true,
      statusCode: 200,
      message: 'Banners retrieved',
      timestamp: '2026-12-05T00:00:00.000Z',
      data: [
        {
          id: 'banner-1',
          placement: 'HOME_HERO',
          title: 'Eid Collection',
          desktopImage: 'https://res.cloudinary.com/diano/image/upload/banners/eid.jpg',
          sortOrder: 0,
          isActive: true,
          createdAt: '2026-12-05T00:00:00.000Z',
          updatedAt: '2026-12-05T00:00:00.000Z',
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

    const res = await listBanners({ page: 1, limit: 20 });
    expect(res.data).toHaveLength(1);
    expect(res.data[0]?.title).toBe('Eid Collection');
    expect(res.meta?.pagination?.totalItems).toBe(1);
  });

  it('uploadBannerImage posts multipart FormData and returns imageUrl', async () => {
    const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      message: 'Banner image uploaded successfully',
      timestamp: '2026-12-05T00:00:00.000Z',
      data: { imageUrl: 'https://res.cloudinary.com/diano/image/upload/banners/hero.webp' },
    });

    const file = new File([new Uint8Array([1, 2, 3])], 'hero.webp', { type: 'image/webp' });
    const url = await uploadBannerImage(file);

    expect(url).toBe('https://res.cloudinary.com/diano/image/upload/banners/hero.webp');
    expect(postSpy).toHaveBeenCalledWith(
      '/banners/upload-image',
      expect.any(FormData),
      expect.objectContaining({
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    );
  });
});

