import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppProviders } from '@/components/providers/app-providers';
import { api } from '@/lib/api/browser-client';
import { downloadReportFile } from '@/features/reports/api/reports.api';
import { SalesReportTab } from '@/features/reports/components/sales-report-tab';
import * as reportsQueries from '@/features/reports/hooks/use-reports-queries';
import * as usePermissionsHook from '@/hooks/use-permissions';

describe('Reports Download & Sales Discounts Regression (BUG-S14-2 & BUG-S14-3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('downloads CSV when api.post returns an unwrapped Blob directly (BUG-S14-3)', async () => {
    const csvBlob = new Blob(['date,sales\n2026-12-01,4500'], { type: 'text/csv' });
    vi.spyOn(api, 'post').mockResolvedValueOnce(csvBlob as unknown as Awaited<ReturnType<typeof api.post>>);

    const createObjectURLSpy = vi.fn().mockReturnValue('blob:mock-report-url');
    const revokeObjectURLSpy = vi.fn();
    Object.defineProperty(window.URL, 'createObjectURL', { value: createObjectURLSpy, writable: true });
    Object.defineProperty(window.URL, 'revokeObjectURL', { value: revokeObjectURLSpy, writable: true });

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    await expect(
      downloadReportFile('sales', { format: 'csv', period: 'last_month' })
    ).resolves.toBeUndefined();

    expect(createObjectURLSpy).toHaveBeenCalledWith(csvBlob);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-report-url');
  });

  it('throws parsed JSON error message when Blob contains error JSON', async () => {
    const errBlob = new Blob([JSON.stringify({ message: 'No data for selected period' })], {
      type: 'application/json',
    });
    // Ensure .text() works in jsdom
    if (typeof errBlob.text !== 'function') {
      Object.defineProperty(errBlob, 'text', {
        value: async () => JSON.stringify({ message: 'No data for selected period' }),
      });
    }
    vi.spyOn(api, 'post').mockResolvedValueOnce(errBlob as unknown as Awaited<ReturnType<typeof api.post>>);

    await expect(
      downloadReportFile('sales', { format: 'csv', period: 'last_month' })
    ).rejects.toThrow('No data for selected period');
  });

  it('renders numeric Discounts Given when backend returns discounts as { total } object (BUG-S14-2)', () => {
    vi.spyOn(usePermissionsHook, 'usePermissions').mockReturnValue({
      permissions: ['report:export', 'analytics:view_finance'],
      isSuperAdmin: true,
      roles: ['super-admin'],
      user: undefined,
      hasPermission: () => true,
      hasAnyPermission: () => true,
      hasAllPermissions: () => true,
      isLoading: false,
      isAuthenticated: true,
    });

    vi.spyOn(reportsQueries, 'useSalesReportSummaryQuery').mockReturnValue({
      data: {
        grossSales: 4500,
        discounts: { total: 250, couponDiscounts: 250 },
        netSales: 4250,
        shippingFees: 100,
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof reportsQueries.useSalesReportSummaryQuery>);

    render(
      <AppProviders>
        <SalesReportTab />
      </AppProviders>
    );

    expect(screen.getByText('250.00')).toBeInTheDocument();
    expect(screen.queryByText(/\[object Object\]/i)).not.toBeInTheDocument();
  });
});
