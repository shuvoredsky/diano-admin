import type { Metadata } from 'next';
import { InventoryManager } from '@/features/inventory';

export const metadata: Metadata = {
  title: 'Stock Audits | DIANO Admin',
  description: 'Physical stock count sessions, variance tracking, and approval ledger',
};

export default function InventoryAuditsPage() {
  return <InventoryManager defaultTab="audits" />;
}

