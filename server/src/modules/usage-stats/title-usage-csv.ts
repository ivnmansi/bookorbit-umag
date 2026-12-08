import type { TitleUsageItem } from '@bookorbit/types';

// Excel in Spanish locales splits on ";" and reads "," as the decimal mark; the BOM makes it detect UTF-8.
export const CSV_BOM = '﻿';
const SEPARATOR = ';';
const HEADER = ['ID libro', 'Título', 'Consultas', 'Lectores distintos', 'Tiempo de lectura (min)'];

export function titleUsageCsvHeader(): string {
  return CSV_BOM + HEADER.map(csvCell).join(SEPARATOR) + '\r\n';
}

export function titleUsageCsvLine(item: TitleUsageItem): string {
  const minutes = (item.readingSeconds / 60).toFixed(1).replace('.', ',');
  return [item.bookId, item.title, item.sessions, item.readers, minutes].map(csvCell).join(SEPARATOR) + '\r\n';
}

function csvCell(value: string | number | null): string {
  if (value === null) return '';
  const raw = String(value);
  // A leading quote stops Excel from evaluating a title such as "=HYPERLINK(...)" as a formula.
  const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[";\n\r]/.test(text) || text !== raw ? `"${text.replace(/"/g, '""')}"` : text;
}
