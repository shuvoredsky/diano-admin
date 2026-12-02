'use client';

import { useState } from 'react';
import { Download, TrendingUp, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MoneyText } from '@/components/shared/money-text';
import { DHAKA_PERIOD_OPTIONS, type DhakaPeriodOption } from '@/lib/utils/dhaka-period';
import { useSalesReportSummaryQuery, useReportExportMutation } from '../hooks/use-reports-queries';
import { SALES_GROUP_BY_OPTIONS } from '../constants/reports.constants';

export function SalesReportTab() {
  const [format, setFormat] = useState<'csv' | 'xlsx'>('csv');
  const [period, setPeriod] = useState<DhakaPeriodOption>('this_month');
  const [groupBy, setGroupBy] = useState<'day' | 'week' | 'month'>('day');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);

  const { data: summary, isLoading, isError, error, refetch } = useSalesReportSummaryQuery(
    period,
    from || undefined,
    to || undefined
  );

  const exportMutation = useReportExportMutation('sales');

  const handleExport = async () => {
    setExportError(null);
    try {
      await exportMutation.mutateAsync({
        format,
        period: period !== 'custom' ? period : undefined,
        from: from ? new Date(from).toISOString() : undefined,
        to: to ? new Date(to).toISOString() : undefined,
        group_by: groupBy,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Export failed';
      setExportError(msg);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2 border-b border-border/60 pb-3">
          <TrendingUp className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-bold text-foreground">Sales Revenue Export Parameters</h3>
        </div>

        {exportError && (
          <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-2.5 text-xs text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{exportError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Reporting Period (Dhaka)</Label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as DhakaPeriodOption)}
              className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-hidden cursor-pointer"
            >
              {DHAKA_PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Interval Grouping</Label>
            <select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as 'day' | 'week' | 'month')}
              className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-hidden cursor-pointer"
            >
              {SALES_GROUP_BY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Export Format</Label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'csv' | 'xlsx')}
              className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-hidden cursor-pointer"
            >
              <option value="csv">CSV Spreadsheet (.csv)</option>
              <option value="xlsx">Excel Workbook (.xlsx)</option>
            </select>
          </div>
        </div>

        {period === 'custom' && (
          <div className="grid grid-cols-2 gap-3 max-w-md pt-1">
            <div className="space-y-1">
              <Label htmlFor="sales-from" className="text-xs">From Date</Label>
              <Input
                id="sales-from"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sales-to" className="text-xs">To Date</Label>
              <Input
                id="sales-to"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-end pt-2">
          <Button
            size="sm"
            onClick={handleExport}
            disabled={exportMutation.isPending}
            className="gap-2 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {exportMutation.isPending ? 'Generating Export...' : `Download Sales (${format.toUpperCase()})`}
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
          Sales Summary Snapshot (Live API)
        </h4>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl bg-muted/40 animate-pulse" />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-border p-4 text-xs text-muted-foreground flex items-center justify-between">
            <span>Failed to load sales summary: {error instanceof Error ? error.message : 'Unknown'}</span>
            <Button variant="ghost" size="sm" onClick={() => refetch()} className="gap-1 cursor-pointer">
              <RefreshCw className="h-3 w-3" /> Retry
            </Button>
          </div>
        ) : summary ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-4">
              <span className="text-[11px] text-muted-foreground block">Gross Sales</span>
              <span className="text-lg font-bold text-foreground">
                <MoneyText amount={summary.grossSales || '0.00'} />
              </span>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <span className="text-[11px] text-muted-foreground block">Discounts Given</span>
              <span className="text-lg font-bold text-destructive">
                <MoneyText
                  amount={
                    typeof summary.discounts === 'object' && summary.discounts !== null
                      ? (summary.discounts.total ?? '0.00')
                      : (summary.discounts ?? '0.00')
                  }
                />
              </span>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <span className="text-[11px] text-muted-foreground block">Net Sales</span>
              <span className="text-lg font-bold text-emerald-600">
                <MoneyText amount={summary.netSales || '0.00'} />
              </span>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <span className="text-[11px] text-muted-foreground block">Shipping Fees Collected</span>
              <span className="text-lg font-bold text-foreground">
                <MoneyText amount={summary.shippingFees || summary.shipping || '0.00'} />
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

