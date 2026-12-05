const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/**
 * Converts a `datetime-local` string (`YYYY-MM-DDTHH:mm`) or date string (`YYYY-MM-DD`)
 * interpreted in Asia/Dhaka (UTC+06:00) into a UTC ISO-8601 string.
 */
export function dhakaLocalToIso(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';

  // Already has timezone info (Z or +HH:MM / -HH:MM)
  if (/(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed)) {
    const parsed = new Date(trimmed);
    return isNaN(parsed.getTime()) ? '' : parsed.toISOString();
  }

  // Date-only fallback: treat as 00:00 in Asia/Dhaka
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T00:00:00+06:00`
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
      ? `${trimmed}:00+06:00`
      : `${trimmed}+06:00`;

  const parsed = new Date(normalized);
  return isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

/**
 * Converts a UTC ISO-8601 string into an Asia/Dhaka `YYYY-MM-DDTHH:mm` value
 * suitable for `<input type="datetime-local" />`.
 */
export function isoToDhakaLocal(iso: string): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (isNaN(parsed.getTime())) return '';

  const dhakaDate = new Date(parsed.getTime() + DHAKA_OFFSET_MS);
  const year = dhakaDate.getUTCFullYear();
  const month = String(dhakaDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dhakaDate.getUTCDate()).padStart(2, '0');
  const hours = String(dhakaDate.getUTCHours()).padStart(2, '0');
  const minutes = String(dhakaDate.getUTCMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

