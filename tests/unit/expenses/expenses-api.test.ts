import { describe, it, expect, vi, beforeEach } from 'vitest';
import { api } from '@/lib/api/browser-client';
import { fetchExpenses } from '@/features/expenses/api/expenses.api';
import type { ExpenseEntity } from '@/features/expenses/types/expenses.types';

describe('fetchExpenses API envelope regression (BUG-S14-1)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the full ApiSuccessResponse<ExpenseEntity[]> without double-unwrapping res.data', async () => {
    const mockExpense: ExpenseEntity = {
      id: 'exp-1',
      category: 'UTILITIES',
      amount: '2500.00',
      date: '2026-12-02T00:00:00.000Z',
      note: 'Electricity bill',
      createdBy: 'admin-1',
      createdAt: '2026-12-02T00:00:00.000Z',
      updatedAt: '2026-12-02T00:00:00.000Z',
    };

    const envelope = {
      success: true as const,
      statusCode: 200,
      message: 'Expenses retrieved',
      data: [mockExpense],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      timestamp: '2026-12-02T00:00:00.000Z',
    };

    vi.spyOn(api, 'get').mockResolvedValueOnce(envelope);

    const result = await fetchExpenses({ page: 1, limit: 20 });

    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.id).toBe('exp-1');
    expect((result.meta as { total?: number })?.total).toBe(1);
  });
});
