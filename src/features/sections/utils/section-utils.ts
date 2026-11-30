import { formatInTimeZone } from 'date-fns-tz';
import { DHAKA_TIMEZONE } from '@/components/shared/date-text';
import type { SectionItem } from '../types/sections.types';

/**
 * Flattens a nested sections tree into a single array while preserving parentId links.
 */
export function flattenSectionTree(nodes: SectionItem[], parentId: string | null = null): SectionItem[] {
  const result: SectionItem[] = [];
  for (const node of nodes) {
    const normalized: SectionItem = {
      ...node,
      parentId: node.parentId ?? parentId,
    };
    result.push(normalized);
    if (Array.isArray(node.children) && node.children.length > 0) {
      result.push(...flattenSectionTree(node.children, node.id));
    }
  }
  return result;
}

/**
 * Recursively collects all descendant IDs of a section to block cyclic parent assignment.
 */
export function getSectionDescendantIds(targetId: string, flatSections: SectionItem[]): Set<string> {
  const descendants = new Set<string>();
  const queue = [targetId];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const sec of flatSections) {
      if (sec.parentId === curr && !descendants.has(sec.id)) {
        descendants.add(sec.id);
        queue.push(sec.id);
      }
    }
  }
  return descendants;
}

/**
 * Resolves full path label (e.g. "Home > Eid Special") for a section ID.
 */
export function getSectionPath(sectionId: string, flatSections: SectionItem[]): string {
  const map = new Map(flatSections.map((s) => [s.id, s]));
  const parts: string[] = [];
  const visited = new Set<string>();
  let curr = map.get(sectionId);

  while (curr && !visited.has(curr.id)) {
    visited.add(curr.id);
    parts.unshift(curr.name);
    curr = curr.parentId ? map.get(curr.parentId) : undefined;
  }
  return parts.join(' > ');
}

/**
 * Converts an ISO timestamp string into an HTML datetime-local value in Asia/Dhaka (UTC+06:00).
 */
export function toDhakaDateTimeLocal(isoString: string | null | undefined): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return '';
  return formatInTimeZone(date, DHAKA_TIMEZONE, "yyyy-MM-dd'T'HH:mm");
}

/**
 * Converts an HTML datetime-local value (interpreted in Asia/Dhaka UTC+06:00) into an ISO-8601 UTC string.
 */
export function fromDhakaDateTimeLocal(localValue: string | null | undefined): string | null {
  if (!localValue || !localValue.trim()) return null;
  const trimmed = localValue.trim();
  const normalized = trimmed.length === 16 ? `${trimmed}:00+06:00` : `${trimmed}+06:00`;
  const parsed = new Date(normalized);
  if (isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

