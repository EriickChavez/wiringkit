import type { CopyValues } from './types.js';

export function formatCopy<T extends string>(
  template: T,
  values: CopyValues<T>,
): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const record = values as Record<string, string | number>;
    const value = record[key];
    return value === undefined ? `{${key}}` : String(value);
  });
}
