import type { CopyLocales } from './types.js';

function escapeCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function copyToCsv<
  Id extends string,
  Locale extends string,
>(locales: CopyLocales<Id, Locale>): string {
  const localeNames = Object.keys(locales) as Locale[];
  const firstLocale = localeNames[0];
  const ids =
    firstLocale === undefined
      ? []
      : (Object.keys(locales[firstLocale]) as Id[]);

  const header = ['id', ...localeNames].map(escapeCell).join(',');
  const rows = ids.map((id) =>
    [
      id,
      ...localeNames.map((locale) => locales[locale][id] ?? ''),
    ]
      .map(escapeCell)
      .join(','),
  );

  return [header, ...rows].join('\n') + '\n';
}
